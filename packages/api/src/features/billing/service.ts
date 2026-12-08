import { randomUUID } from "node:crypto";
import { ORPCError } from "@orpc/server";
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import {
	adminAudit,
	billingAdminAlert,
	billingCreditLedger,
	billingOrder,
	billingOrderEmail,
	billingOrderItem,
	billingPlan,
	billingPlanItem,
	invoice,
	user,
} from "@reactive-resume/db/schema";
import { env } from "@reactive-resume/env/server";
import { issueInvoice } from "../invoice/service";
import { getStorageService, inferContentType } from "../storage/service";
import { canAcceptProof, computeExpiry } from "./expiry";
import { closeGatewayTransaction } from "./gateway-close";
import { likeContains } from "./like-pattern";
import { chargeQris, fetchQrImage, MidtransError } from "./midtrans";
import { createQrisTransaction, paywuzFeeIdr, PaywuzError } from "./paywuz";
import { proofRejection } from "./proof";
import { gatewaySettleAction } from "./settle-policy";

export type CreditKind = "application" | "interview" | "coach";
export type PlanKind = CreditKind | "bundle";
export type PlanItem = { kind: CreditKind; credits: number };

/** Nomor HP yang dikirim ke Paywuz saat pembeli belum pernah menyimpan nomornya. Metadata saja. */
const DEFAULT_BUYER_PHONE = "080000000000";
export type OrderStatus = "menunggu_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak" | "hangus" | "refund";
export type PaymentMethod = "qris" | "wa";
/** Jalur pembayaran sebuah pesanan: manual (QRIS statis) atau lewat gateway. */
export type OrderProvider = "manual" | "midtrans" | "paywuz";

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
	menunggu_bayar: "Menunggu pembayaran",
	menunggu_verifikasi: "Menunggu verifikasi",
	lunas: "Lunas",
	ditolak: "Ditolak",
	hangus: "Hangus",
	refund: "Dana dikembalikan",
};

/** Bentuk yang dikirim ke klien, dipangkas supaya cocok dengan kontrak DTO. */
export type OrderDto = {
	id: string;
	planCode: string;
	planName: string;
	kind: PlanKind;
	credits: number;
	items: PlanItem[];
	amountIdr: number;
	uniqueCode: number;
	totalIdr: number;
	status: OrderStatus;
	paymentMethod: PaymentMethod;
	provider: OrderProvider;
	qrString: string | null;
	buyerName: string | null;
	buyerPhone: string | null;
	proofPath: string | null;
	proofNote: string | null;
	rejectionReason: string | null;
	refundReason: string | null;
	refundedAt: Date | null;
	createdAt: Date;
	verifiedAt: Date | null;
	expiresAt: Date | null;
};

type OrderRow = typeof billingOrder.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function toOrderDto(order: OrderRow, items?: PlanItem[]): OrderDto {
	const resolved =
		items ?? (order.kind === "bundle" ? [] : [{ kind: order.kind as CreditKind, credits: order.credits }]);
	return {
		id: order.id,
		planCode: order.planCode,
		planName: order.planName,
		kind: order.kind as PlanKind,
		credits: order.credits,
		items: resolved,
		amountIdr: order.amountIdr,
		uniqueCode: order.uniqueCode,
		totalIdr: order.totalIdr,
		status: order.status as OrderStatus,
		paymentMethod: order.paymentMethod as PaymentMethod,
		provider: order.provider === "midtrans" ? "midtrans" : order.provider === "paywuz" ? "paywuz" : "manual",
		qrString: order.qrString ?? null,
		buyerName: order.buyerName ?? null,
		buyerPhone: order.buyerPhone ?? null,
		proofPath: order.proofPath,
		proofNote: order.proofNote,
		rejectionReason: order.rejectionReason,
		refundReason: order.refundReason ?? null,
		refundedAt: order.refundedAt ?? null,
		createdAt: order.createdAt,
		verifiedAt: order.verifiedAt,
		expiresAt: order.expiresAt,
	};
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Tengah malam WIB pada tanggal kalender WIB yang memuat `date`, dikembalikan sebagai waktu UTC. */
function startOfWibDay(date: Date) {
	const wib = new Date(date.getTime() + WIB_OFFSET_MS);
	wib.setUTCHours(0, 0, 0, 0);
	return new Date(wib.getTime() - WIB_OFFSET_MS);
}

export function assertAdmin(role: string | null | undefined) {
	if (role !== "admin") throw new ORPCError("FORBIDDEN", { message: "Butuh peran admin untuk tindakan ini." });
}

async function sumCredits(tx: Tx | typeof db, userId: string, kind: CreditKind) {
	const [row] = await tx
		.select({ total: sql<number>`coalesce(sum(${billingCreditLedger.delta}), 0)::int` })
		.from(billingCreditLedger)
		.where(and(eq(billingCreditLedger.userId, userId), eq(billingCreditLedger.kind, kind)));
	return row?.total ?? 0;
}

/**
 * Saldo per jenis untuk user yang diminta saja. Tanpa batas ini query menjumlah seluruh ledger semua akun,
 * yang tumbuh dengan setiap akun, untuk baris yang tidak ikut dikirim.
 */
export function ledgerTotalsOf(tx: Tx | typeof db, userIds: string[]) {
	if (userIds.length === 0) return Promise.resolve([]);
	return tx
		.select({
			userId: billingCreditLedger.userId,
			kind: billingCreditLedger.kind,
			total: sql<number>`coalesce(sum(${billingCreditLedger.delta}), 0)::int`,
		})
		.from(billingCreditLedger)
		.where(inArray(billingCreditLedger.userId, userIds))
		.groupBy(billingCreditLedger.userId, billingCreditLedger.kind);
}

/** Isi katalog satu paket; paket lama tanpa baris item dibaca dari kolom kind/credits. */
async function planItemsOf(
	tx: Tx | typeof db,
	plan: Pick<typeof billingPlan.$inferSelect, "id" | "kind" | "credits">,
): Promise<PlanItem[]> {
	const rows = await tx
		.select({ kind: billingPlanItem.kind, credits: billingPlanItem.credits })
		.from(billingPlanItem)
		.where(eq(billingPlanItem.planId, plan.id))
		.orderBy(
			sql`case ${billingPlanItem.kind} when 'application' then 0 when 'interview' then 1 when 'coach' then 2 else 3 end`,
		);
	if (rows.length > 0) return rows as PlanItem[];
	if (plan.kind === "bundle") return [];
	return [{ kind: plan.kind as CreditKind, credits: plan.credits }];
}

/** Salinan isi order; order lama tanpa baris item dibaca dari kolom kind/credits. */
async function orderItemsOf(tx: Tx | typeof db, order: OrderRow): Promise<PlanItem[]> {
	const rows = await tx
		.select({ kind: billingOrderItem.kind, credits: billingOrderItem.credits })
		.from(billingOrderItem)
		.where(eq(billingOrderItem.orderId, order.id))
		.orderBy(
			sql`case ${billingOrderItem.kind} when 'application' then 0 when 'interview' then 1 when 'coach' then 2 else 3 end`,
		);
	if (rows.length > 0) return rows as PlanItem[];
	if (order.kind === "bundle") return [];
	return [{ kind: order.kind as CreditKind, credits: order.credits }];
}

/** Satu query untuk daftar order, supaya tabel riwayat tidak melakukan N+1. */
async function orderItemsFor(orders: OrderRow[]): Promise<Map<string, PlanItem[]>> {
	const ids = orders.map((order) => order.id);
	if (ids.length === 0) return new Map();
	const rows = await db
		.select({ orderId: billingOrderItem.orderId, kind: billingOrderItem.kind, credits: billingOrderItem.credits })
		.from(billingOrderItem)
		.where(inArray(billingOrderItem.orderId, ids))
		.orderBy(
			sql`case ${billingOrderItem.kind} when 'application' then 0 when 'interview' then 1 when 'coach' then 2 else 3 end`,
		);
	const map = new Map<string, PlanItem[]>();
	for (const row of rows) {
		const list = map.get(row.orderId) ?? [];
		list.push({ kind: row.kind as CreditKind, credits: row.credits });
		map.set(row.orderId, list);
	}
	return map;
}

function itemsOf(order: OrderRow, map: Map<string, PlanItem[]>): PlanItem[] {
	const items = map.get(order.id);
	if (items && items.length > 0) return items;
	if (order.kind === "bundle") return [];
	return [{ kind: order.kind as CreditKind, credits: order.credits }];
}

/** Kode 0–999 supaya nominal unik dan mudah dicocokkan di mutasi; hindari tabrakan dengan order terbuka hari ini. */
async function pickUniqueCode(amountIdr: number) {
	for (let attempt = 0; attempt < 12; attempt += 1) {
		const code = Math.floor(Math.random() * 1000);
		const [clash] = await db
			.select({ id: billingOrder.id })
			.from(billingOrder)
			.where(
				and(
					eq(billingOrder.uniqueCode, code),
					eq(billingOrder.amountIdr, amountIdr),
					or(eq(billingOrder.status, "menunggu_bayar"), eq(billingOrder.status, "menunggu_verifikasi")),
					sql`${billingOrder.createdAt} > now() - interval '3 days'`,
				),
			)
			.limit(1);
		if (!clash) return code;
	}
	return Math.floor(Math.random() * 1000);
}

async function balancesFor(userId: string) {
	const rows = await db
		.select({ kind: billingCreditLedger.kind, total: sql<number>`coalesce(sum(${billingCreditLedger.delta}), 0)::int` })
		.from(billingCreditLedger)
		.where(eq(billingCreditLedger.userId, userId))
		.groupBy(billingCreditLedger.kind);

	const map = new Map(rows.map((row) => [row.kind, row.total]));
	return {
		application: map.get("application") ?? 0,
		interview: map.get("interview") ?? 0,
		coach: map.get("coach") ?? 0,
	};
}

function csvCell(value: string | number | null | undefined) {
	const text = value === null || value === undefined ? "" : String(value);
	return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

type SettleSource = "admin" | "midtrans" | "paywuz";

type SettleInput = {
	orderId: string;
	actorId: string | null;
	source: SettleSource;
	transactionId?: string | null | undefined;
};

/**
 * Satu-satunya jalur yang boleh menambah kredit dari sebuah pesanan. Dipakai tombol Verifikasi admin dan
 * webhook Midtrans, supaya keduanya tidak bisa memberi kredit dua kali atau memakai aturan berbeda.
 */
async function settleOrderInTx(tx: Tx, input: SettleInput) {
	// Dua admin, atau admin dan webhook, bisa tiba bersamaan. Kunci barisnya sebelum membaca status.
	await tx.execute(sql`select id from billing_order where id = ${input.orderId} for update`);
	const [order] = await tx.select().from(billingOrder).where(eq(billingOrder.id, input.orderId)).limit(1);
	if (!order) throw new ORPCError("NOT_FOUND", { message: "Order tidak ditemukan." });

	if (input.source === "admin") {
		if (order.status === "lunas") throw new ORPCError("BAD_REQUEST", { message: "Order ini sudah lunas." });
		if (order.status !== "menunggu_verifikasi") {
			throw new ORPCError("BAD_REQUEST", {
				message: `Order berstatus ${ORDER_STATUS_LABEL[order.status as OrderStatus]}. Bukti belum diunggah.`,
			});
		}
	} else {
		const action = gatewaySettleAction(order.status as OrderStatus);
		// Notifikasi gateway bisa datang dua kali; yang kedua tidak boleh menambah saldo.
		if (action === "duplicate") return { order, items: await orderItemsOf(tx, order), settled: false as const };
		if (action === "ignore") {
			// Pesanan yang sudah direfund tidak boleh dapat kredit lagi dari notifikasi ulang. Catat supaya admin tahu.
			await tx.insert(adminAudit).values({
				actorId: null,
				action: "order.settle_ignored",
				targetType: "billing_order",
				targetId: order.id,
				detail: { source: input.source, transactionId: input.transactionId ?? null, status: order.status },
			});
			return { order, items: await orderItemsOf(tx, order), settled: false as const };
		}
	}

	const previousStatus = order.status as OrderStatus;
	const items = await orderItemsOf(tx, order);
	if (items.length === 0) {
		throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Order ini tidak punya rincian kredit." });
	}

	const balances = new Map<CreditKind, number>();
	for (const item of items) {
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${order.userId}:${item.kind}`}))`);
		const current = await sumCredits(tx, order.userId, item.kind);
		const balanceAfter = current + item.credits;
		balances.set(item.kind, balanceAfter);

		await tx.insert(billingCreditLedger).values({
			userId: order.userId,
			kind: item.kind,
			delta: item.credits,
			// A code, not a sentence: the ledger outlives the interface language it was written in.
			reason: `purchase:${order.planCode}`,
			orderId: order.id,
			balanceAfter,
			actorId: input.actorId,
		});
	}

	const totalBalanceAfter = [...balances.values()].reduce((sum, value) => sum + value, 0);
	const [updated] = await tx
		.update(billingOrder)
		.set({ status: "lunas", verifiedBy: input.actorId, verifiedAt: new Date(), rejectionReason: null })
		.where(eq(billingOrder.id, order.id))
		.returning();
	if (!updated) throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Order gagal diperbarui." });

	const [customer] = await tx
		.select({ name: user.name, email: user.email })
		.from(user)
		.where(eq(user.id, order.userId))
		.limit(1);
	if (!customer) throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Pembeli order ini tidak ditemukan." });

	await issueInvoice(tx, { order: updated, customer, balanceAfter: totalBalanceAfter, items });

	await tx.insert(adminAudit).values({
		actorId: input.actorId,
		action: input.source === "admin" ? "order.verify" : "order.settle",
		targetType: "billing_order",
		targetId: order.id,
		detail: {
			totalIdr: order.totalIdr,
			credits: order.credits,
			kind: order.kind,
			items,
			balances: Object.fromEntries(balances),
			...(input.source === "midtrans" || input.source === "paywuz"
				? {
						source: input.source,
						transactionId: input.transactionId ?? null,
						previousStatus,
						// Uang yang masuk setelah pesanan hangus tetap dihormati, tapi harus kelihatan di audit.
						lateSettlement: previousStatus === "hangus",
						afterRejection: previousStatus === "ditolak",
					}
				: {}),
		},
	});

	return { order: updated, items, settled: true as const };
}

/**
 * Gateway hanya dipakai kalau dinyalakan dan kuncinya lengkap. Tanpa kunci aplikasi berjalan
 * seperti sebelumnya, jadi menyalakan flag tanpa kunci tidak pernah sampai ke sini.
 */
function midtransReady(): boolean {
	return Boolean(env.MIDTRANS_ENABLED && env.MIDTRANS_SERVER_KEY && env.MIDTRANS_SIGNATURE_SECRET_KEY);
}

/** Paywuz dipakai lebih dulu kalau menyala: biaya QRIS-nya lebih murah dan tidak butuh KYC badan usaha. */
function paywuzReady(): boolean {
	return Boolean(env.PAYWUZ_ENABLED && env.PAYWUZ_API_KEY);
}

/** Kode galat untuk pembeli saat gateway tidak bisa menerbitkan QR. Web memakainya untuk ajakan coba lagi + WhatsApp. */
export const GATEWAY_UNAVAILABLE = "GATEWAY_UNAVAILABLE";

/**
 * Gateway gagal menerbitkan QR. Pesanan tidak turun ke jalur manual: QR statis dan unggah bukti
 * hanya cadangan admin. QR yang telanjur dibuat ditutup di gateway, pesanan ditutup dengan alasan
 * tercatat (tetap disimpan supaya webhook atau rekonsiliasi masih menemukannya), email "pesanan
 * dibuat" yang belum terkirim dibatalkan, lalu pembeli diminta mencoba lagi.
 */
async function abandonFailedCharge(order: OrderRow, error: unknown): Promise<never> {
	console.error(`[${order.provider}] charge gagal, pesanan ditutup`, {
		orderId: order.id,
		message: error instanceof Error ? error.message : String(error),
	});
	await closeGatewayTransaction(order, "charge gagal");
	const now = new Date();
	await db
		.update(billingOrder)
		.set({ status: "hangus", rejectionReason: "gateway_gagal", expiresAt: now, updatedAt: now })
		.where(and(eq(billingOrder.id, order.id), eq(billingOrder.status, "menunggu_bayar")));
	await db
		.delete(billingOrderEmail)
		.where(
			and(
				eq(billingOrderEmail.orderId, order.id),
				eq(billingOrderEmail.kind, "dibuat"),
				eq(billingOrderEmail.status, "pending"),
			),
		);
	throw new ORPCError("SERVICE_UNAVAILABLE", {
		message: "Pembayaran QRIS sedang gangguan. Kamu tidak ditagih. Coba lagi beberapa menit lagi.",
		data: { code: GATEWAY_UNAVAILABLE },
	});
}

/**
 * Membuat QRIS di Midtrans untuk pesanan yang baru dibuat, lalu menyimpan gambarnya sendiri.
 * Gagal di langkah mana pun menutup pesanan lewat `abandonFailedCharge`.
 */
async function chargeGatewayOrder(order: OrderRow, items: PlanItem[], providerOrderId: string): Promise<OrderDto> {
	const expiresAt = order.expiresAt ?? computeExpiry(order.createdAt);
	try {
		const charge = await chargeQris({
			providerOrderId,
			amountIdr: order.totalIdr,
			planName: order.planName,
			createdAt: order.createdAt,
			expiresAt,
		});
		if (!charge.qrImageUrl) throw new MidtransError("Midtrans tidak mengirim gambar QR.", 502);
		const png = await fetchQrImage(charge.qrImageUrl);
		if (!png) throw new MidtransError("Gambar QR Midtrans tidak bisa diambil.", 502);

		const qrPath = `uploads/${order.userId}/billing/qr-${order.id}.png`;
		await getStorageService().write({ key: qrPath, data: png, contentType: "image/png" });

		const [ready] = await db
			.update(billingOrder)
			.set({ providerTxId: charge.transactionId, qrPath })
			.where(eq(billingOrder.id, order.id))
			.returning();
		return toOrderDto(ready ?? order, items);
	} catch (error) {
		return abandonFailedCharge(order, error);
	}
}

/**
 * Paywuz mengirim QR dalam bentuk string, jadi tidak ada gambar yang perlu diunduh. Gagal di sini
 * juga menutup pesanan lewat `abandonFailedCharge`.
 */
async function chargePaywuzOrder(
	order: OrderRow,
	items: PlanItem[],
	providerOrderId: string,
	buyer: { name: string; phone: string; email: string },
): Promise<OrderDto> {
	try {
		const tx = await createQrisTransaction({
			orderId: providerOrderId,
			amountIdr: order.totalIdr,
			customerName: buyer.name,
			phone: buyer.phone,
			email: buyer.email,
		});
		if (!tx.qrString) throw new PaywuzError("Paywuz tidak mengirim QR.", 502);

		const [ready] = await db
			.update(billingOrder)
			// Paywuz mengirim batas bayarnya sendiri; hitung mundur di popup harus memakai itu, bukan tebakan kita.
			.set({ providerTxId: tx.id, qrString: tx.qrString, ...(tx.expiresAt ? { expiresAt: tx.expiresAt } : {}) })
			.where(eq(billingOrder.id, order.id))
			.returning();
		return toOrderDto(ready ?? order, items);
	} catch (error) {
		return abandonFailedCharge(order, error);
	}
}

export const billingService = {
	async listPlans() {
		const plans = await db
			.select({
				id: billingPlan.id,
				code: billingPlan.code,
				name: billingPlan.name,
				description: billingPlan.description,
				kind: billingPlan.kind,
				priceIdr: billingPlan.priceIdr,
				compareAtIdr: billingPlan.compareAtIdr,
				credits: billingPlan.credits,
			})
			.from(billingPlan)
			.where(eq(billingPlan.active, true))
			.orderBy(billingPlan.sortOrder, billingPlan.createdAt);
		const items = await Promise.all(plans.map((plan) => planItemsOf(db, plan)));
		const gateway: OrderProvider = paywuzReady() ? "paywuz" : midtransReady() ? "midtrans" : "manual";
		return {
			plans: plans.map((plan, index) => ({
				code: plan.code,
				name: plan.name,
				description: plan.description,
				kind: plan.kind as PlanKind,
				priceIdr: plan.priceIdr,
				compareAtIdr: plan.compareAtIdr ?? null,
				credits: plan.credits,
				items: items[index] ?? [],
			})),
			gateway,
		};
	},

	balances(userId: string) {
		return balancesFor(userId);
	},

	/** Data pembeli yang tersimpan di akun, dipakai popup harga untuk tahu apakah nomor HP masih perlu diminta. */
	async buyerProfile(userId: string) {
		const [me] = await db.select({ name: user.name, phone: user.phone }).from(user).where(eq(user.id, userId)).limit(1);
		if (me?.phone) return { name: me?.name ?? null, phone: me.phone };

		// Akun lama belum punya nomor: pakai nomor dari pesanan terakhir dan simpan sekali, supaya
		// profil tidak kosong hanya karena kolomnya baru ditambahkan.
		const [last] = await db
			.select({ phone: billingOrder.buyerPhone })
			.from(billingOrder)
			.where(and(eq(billingOrder.userId, userId), isNotNull(billingOrder.buyerPhone)))
			.orderBy(desc(billingOrder.createdAt))
			.limit(1);
		const phone = last?.phone?.trim();
		if (!phone || phone === DEFAULT_BUYER_PHONE) return { name: me?.name ?? null, phone: null };

		await db.update(user).set({ phone }).where(eq(user.id, userId));
		return { name: me?.name ?? null, phone };
	},

	async updateBuyerPhone(userId: string, phone: string) {
		const [me] = await db
			.update(user)
			.set({ phone: phone.trim() })
			.where(eq(user.id, userId))
			.returning({ name: user.name, phone: user.phone });
		if (!me) throw new ORPCError("NOT_FOUND", { message: "Akun tidak ditemukan." });
		return { name: me.name, phone: me.phone };
	},

	/** Riwayat kredit: dari mana masuk dan untuk apa dipakai. */
	async ledger(userId: string, limit: number | undefined = 30) {
		const rows = await db
			.select()
			.from(billingCreditLedger)
			.where(eq(billingCreditLedger.userId, userId))
			.orderBy(desc(billingCreditLedger.createdAt))
			.limit(limit);

		return {
			entries: rows.map((row) => ({
				id: row.id,
				kind: row.kind as CreditKind,
				delta: row.delta,
				reason: row.reason,
				balanceAfter: row.balanceAfter,
				orderId: row.orderId ?? null,
				createdAt: row.createdAt,
			})),
		};
	},

	/** Riwayat kredit pengguna lain, dibaca admin saat menelusuri saldo yang tidak cocok. */
	async adminUserLedger(input: { role?: string | null | undefined; userId: string; limit?: number | undefined }) {
		assertAdmin(input.role);
		const rows = await db
			.select()
			.from(billingCreditLedger)
			.where(eq(billingCreditLedger.userId, input.userId))
			.orderBy(desc(billingCreditLedger.createdAt))
			.limit(input.limit ?? 40);
		return {
			entries: rows.map((row) => ({
				id: row.id,
				kind: row.kind as CreditKind,
				delta: row.delta,
				reason: row.reason,
				balanceAfter: row.balanceAfter,
				orderId: row.orderId ?? null,
				createdAt: row.createdAt,
			})),
		};
	},

	async listMyOrders(userId: string, limit: number | undefined = 20) {
		const orders = await db
			.select()
			.from(billingOrder)
			.where(eq(billingOrder.userId, userId))
			.orderBy(desc(billingOrder.createdAt))
			.limit(limit);
		const items = await orderItemsFor(orders);
		return { orders: orders.map((order) => toOrderDto(order, itemsOf(order, items))) };
	},

	/** Pesanan yang paling cepat kedaluwarsa, dipakai strip "lanjutkan bayar" di halaman beli kredit. */
	async activeOrder(userId: string) {
		const [order] = await db
			.select()
			.from(billingOrder)
			.where(
				and(
					eq(billingOrder.userId, userId),
					eq(billingOrder.status, "menunggu_bayar"),
					gt(billingOrder.expiresAt, new Date()),
				),
			)
			.orderBy(asc(billingOrder.expiresAt))
			.limit(1);
		return { order: order ? toOrderDto(order, await orderItemsOf(db, order)) : null };
	},

	/** Status satu pesanan untuk popup. Pesanan akun lain dibalas 404, sama seperti invoice. */
	async orderStatus(userId: string, orderId: string) {
		const [order] = await db.select().from(billingOrder).where(eq(billingOrder.id, orderId)).limit(1);
		if (!order || order.userId !== userId) throw new ORPCError("NOT_FOUND", { message: "Order tidak ditemukan." });

		const [issued] = await db
			.select({ id: invoice.id, number: invoice.number })
			.from(invoice)
			.where(eq(invoice.orderId, order.id))
			.limit(1);

		return {
			order: toOrderDto(order, await orderItemsOf(db, order)),
			invoiceId: issued?.id ?? null,
			invoiceNumber: issued?.number ?? null,
			balances: await balancesFor(userId),
		};
	},

	/**
	 * The buyer closes an unpaid order themselves, the way the sweep closes one whose time ran out: it turns `hangus`,
	 * so a payment that still lands is settled as a late settlement and reconciliation keeps checking it for a day.
	 * Only `menunggu_bayar` can be cancelled; asking again for an order already `hangus` is a no-op.
	 */
	async cancelOrder(userId: string, orderId: string) {
		const [order] = await db.select().from(billingOrder).where(eq(billingOrder.id, orderId)).limit(1);
		if (!order || order.userId !== userId) throw new ORPCError("NOT_FOUND", { message: "Order tidak ditemukan." });
		if (order.status === "hangus") return toOrderDto(order, await orderItemsOf(db, order));
		if (order.status !== "menunggu_bayar") {
			throw new ORPCError("BAD_REQUEST", { message: "Pesanan ini tidak bisa dibatalkan lagi." });
		}

		const now = new Date();
		const [cancelled] = await db
			.update(billingOrder)
			.set({ status: "hangus", expiresAt: now, updatedAt: now })
			// Only while still unpaid: a settlement or a sweep that got there first keeps its result.
			.where(and(eq(billingOrder.id, order.id), eq(billingOrder.status, "menunggu_bayar")))
			.returning();
		if (!cancelled) throw new ORPCError("CONFLICT", { message: "Status pesanan berubah. Muat ulang halaman." });

		// Close the QR at the gateway too, best effort. If it fails, a payment that still arrives is settled late.
		await closeGatewayTransaction(cancelled, "dibatalkan pembeli");

		return toOrderDto(cancelled, await orderItemsOf(db, cancelled));
	},

	/** Dipakai notifikasi Midtrans: order_id gateway disimpan per pesanan dan harus unik. */
	async orderByProviderId(providerOrderId: string) {
		const [order] = await db
			.select()
			.from(billingOrder)
			.where(eq(billingOrder.providerOrderId, providerOrderId))
			.limit(1);
		return order ?? null;
	},

	/** Pembayaran ditolak di sisi Midtrans. Hanya pesanan yang belum dibayar yang boleh berubah. */
	async markRejectedByProvider(providerOrderId: string) {
		const [updated] = await db
			.update(billingOrder)
			.set({ status: "ditolak", rejectionReason: "ditolak_provider" })
			.where(and(eq(billingOrder.providerOrderId, providerOrderId), eq(billingOrder.status, "menunggu_bayar")))
			.returning();
		return updated ? toOrderDto(updated) : null;
	},

	/** Sama seperti di atas, tapi dipanggil rekonsiliasi yang sudah memegang id pesanan kita. */
	async markRejectedByOrderId(orderId: string) {
		const [updated] = await db
			.update(billingOrder)
			.set({ status: "ditolak", rejectionReason: "ditolak_provider" })
			.where(and(eq(billingOrder.id, orderId), eq(billingOrder.status, "menunggu_bayar")))
			.returning();
		return updated ? toOrderDto(updated) : null;
	},

	/** Dipakai rute gambar QR: hanya pemilik pesanan, dan hanya selama pesanan masih bisa dibayar. */
	async qrPathForUser(userId: string, orderId: string) {
		const [order] = await db
			.select({
				userId: billingOrder.userId,
				qrPath: billingOrder.qrPath,
				status: billingOrder.status,
				provider: billingOrder.provider,
			})
			.from(billingOrder)
			.where(eq(billingOrder.id, orderId))
			.limit(1);
		if (!order || order.userId !== userId) return null;
		if (order.provider !== "midtrans" || order.status !== "menunggu_bayar") return null;
		return order.qrPath;
	},

	async createOrder(
		userId: string,
		input: { planCode: string; buyerName?: string | undefined; buyerPhone?: string | undefined },
	) {
		const planCode = input.planCode;
		const [plan] = await db
			.select()
			.from(billingPlan)
			.where(and(eq(billingPlan.code, planCode), eq(billingPlan.active, true)))
			.limit(1);
		if (!plan) throw new ORPCError("NOT_FOUND", { message: "Paket tidak ditemukan atau sudah tidak dijual." });
		const planItems = await planItemsOf(db, plan);
		if (plan.kind === "bundle" && planItems.length === 0) {
			throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Paket bundel ini belum punya isi." });
		}
		const totalCredits = planItems.reduce((sum, item) => sum + item.credits, 0);

		// Menekan beli dua kali tidak boleh melahirkan dua pesanan. Yang masih hidup dipakai ulang.
		const [active] = await db
			.select()
			.from(billingOrder)
			.where(
				and(
					eq(billingOrder.userId, userId),
					eq(billingOrder.planCode, planCode),
					eq(billingOrder.status, "menunggu_bayar"),
					gt(billingOrder.expiresAt, new Date()),
				),
			)
			.orderBy(asc(billingOrder.expiresAt))
			.limit(1);
		if (active) return toOrderDto(active, await orderItemsOf(db, active));

		// Pesanan gateway dibayar dengan nominal pas, jadi kode unik hanya dipakai jalur manual.
		// Nilai 0 juga yang membuat baris kode unik hilang dari popup dan kuitansi.
		const [customer] = await db
			.select({ name: user.name, email: user.email, phone: user.phone })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		const buyerName = input.buyerName?.trim() || customer?.name?.trim() || "";
		// Nomor HP hanya metadata untuk Paywuz; pembeli tidak ditanya lagi. Nomor asli dipakai bila
		// pernah tersimpan, selebihnya placeholder yang diterima provider.
		const enteredPhone = input.buyerPhone?.trim() || "";
		const buyerPhone = enteredPhone || customer?.phone?.trim() || DEFAULT_BUYER_PHONE;
		const buyerEmail = customer?.email ?? "";
		// Paywuz menolak QRIS tanpa nama, nomor HP, dan email pembeli, jadi tanpa data itu pesanan memakai jalur lain.
		const usePaywuz = paywuzReady() && buyerName.length >= 2 && buyerPhone.length > 0 && buyerEmail.includes("@");
		const useMidtrans = !usePaywuz && midtransReady();
		const gateway = usePaywuz || useMidtrans;
		const provider: OrderProvider = usePaywuz ? "paywuz" : useMidtrans ? "midtrans" : "manual";
		const uniqueCode = gateway ? 0 : await pickUniqueCode(plan.priceIdr);
		const providerOrderId = gateway ? `PF-${randomUUID()}` : null;

		const created = await db.transaction(async (tx) => {
			const [order] = await tx
				.insert(billingOrder)
				.values({
					userId,
					planId: plan.id,
					planCode: plan.code,
					planName: plan.name,
					kind: plan.kind,
					credits: totalCredits,
					amountIdr: plan.priceIdr,
					uniqueCode,
					totalIdr: plan.priceIdr + uniqueCode,
					status: "menunggu_bayar",
					paymentMethod: "qris",
					provider: provider,
					buyerName: buyerName || null,
					buyerPhone: buyerPhone || null,
					providerOrderId,
					expiresAt: computeExpiry(new Date()),
				})
				.returning();

			if (!order) throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Order gagal dibuat." });

			if (enteredPhone && !customer?.phone) {
				await tx.update(user).set({ phone: enteredPhone }).where(eq(user.id, userId));
			}

			if (planItems.length > 0) {
				await tx.insert(billingOrderItem).values(
					planItems.map((item) => ({
						orderId: order.id,
						kind: item.kind,
						credits: item.credits,
					})),
				);
			}

			await tx.insert(billingOrderEmail).values({ orderId: order.id, kind: "dibuat" });

			return order;
		});

		if (!providerOrderId) return toOrderDto(created, planItems);
		if (usePaywuz)
			return chargePaywuzOrder(created, planItems, providerOrderId, {
				name: buyerName,
				phone: buyerPhone,
				email: buyerEmail,
			});
		return chargeGatewayOrder(created, planItems, providerOrderId);
	},

	async attachProof(input: {
		userId: string;
		orderId: string;
		proofPath: string;
		note?: string | undefined;
		paymentMethod?: PaymentMethod | undefined;
	}) {
		const [order] = await db.select().from(billingOrder).where(eq(billingOrder.id, input.orderId)).limit(1);
		if (!order || order.userId !== input.userId)
			throw new ORPCError("NOT_FOUND", { message: "Order tidak ditemukan." });
		if (order.status === "lunas") throw new ORPCError("BAD_REQUEST", { message: "Order ini sudah lunas." });
		if (order.status === "menunggu_verifikasi")
			throw new ORPCError("BAD_REQUEST", { message: "Bukti sudah dikirim dan sedang menunggu verifikasi." });
		if (order.status === "hangus") {
			throw new ORPCError("BAD_REQUEST", { message: "Pesanan ini sudah hangus. Buat pesanan baru untuk melanjutkan." });
		}
		if (!canAcceptProof(order, new Date())) {
			throw new ORPCError("BAD_REQUEST", {
				message: "Waktu pembayaran sudah habis. Buat pesanan baru untuk melanjutkan.",
			});
		}

		// A transfer receipt is read on a phone by an admin, so only a photo passes: JPG or PNG, nothing else.
		const proofPath = input.proofPath.trim().replace(/^\/+/, "");
		const object = await getStorageService().read(proofPath);
		const rejection = proofRejection({
			userId: input.userId,
			path: proofPath,
			object: object ? { contentType: object.contentType, size: object.size, head: object.data.subarray(0, 8) } : null,
		});
		if (rejection) throw new ORPCError("BAD_REQUEST", { message: rejection });

		const [updated] = await db
			.update(billingOrder)
			.set({
				proofPath,
				proofNote: input.note ?? null,
				paymentMethod: input.paymentMethod ?? "qris",
				status: "menunggu_verifikasi",
				rejectionReason: null,
			})
			// Only the two states that can still take a proof. Without this, a request that read the order
			// before an admin verified or the sweep expired it would overwrite that decision.
			.where(and(eq(billingOrder.id, order.id), inArray(billingOrder.status, ["menunggu_bayar", "ditolak"])))
			.returning();

		if (!updated)
			throw new ORPCError("CONFLICT", { message: "Status pesanan berubah. Muat ulang lalu kirim bukti lagi." });

		// Masukkan ke antrean WhatsApp admin. Pengirimannya lewat cron, bukan di request ini,
		// supaya pembeli tidak menunggu penyedia pesan yang bisa lambat atau mati.
		await db
			.insert(billingAdminAlert)
			.values({ orderId: order.id, kind: "bukti_bayar" })
			.onConflictDoUpdate({
				target: [billingAdminAlert.orderId, billingAdminAlert.kind],
				set: { status: "pending", attempts: 0, lastError: null, sentAt: null, createdAt: new Date() },
			});

		return toOrderDto(updated, await orderItemsOf(db, updated));
	},

	/** Dipakai fitur lain sebelum melakukan aksi berbayar; menolak bila saldo kurang. */
	consumeCredit(input: { userId: string; kind: CreditKind; reason: string }) {
		return db.transaction(async (tx) => {
			await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${input.userId}:${input.kind}`}))`);
			const current = await sumCredits(tx, input.userId, input.kind);
			if (current < 1) {
				throw new ORPCError("FORBIDDEN", {
					message:
						input.kind === "coach"
							? "Pesan Asisten AI habis. Beli paket Asisten AI untuk melanjutkan."
							: "Kredit habis. Beli paket di halaman harga untuk melanjutkan.",
					data: { code: "CREDIT_REQUIRED", kind: input.kind, balance: current },
				});
			}
			const remaining = current - 1;
			await tx.insert(billingCreditLedger).values({
				userId: input.userId,
				kind: input.kind,
				delta: -1,
				reason: input.reason,
				balanceAfter: remaining,
				actorId: input.userId,
			});
			return { ok: true as const, remaining };
		});
	},

	/**
	 * Mengembalikan kredit yang sudah dipotong ketika pekerjaan yang dibayar gagal di tengah jalan.
	 * Tetap tercatat di buku besar supaya selisihnya bisa diaudit, bukan diedit diam diam.
	 */
	refundCredit(input: { userId: string; kind: CreditKind; reason: string }) {
		return db.transaction(async (tx) => {
			await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${input.userId}:${input.kind}`}))`);
			const current = await sumCredits(tx, input.userId, input.kind);
			const balance = current + 1;
			await tx.insert(billingCreditLedger).values({
				userId: input.userId,
				kind: input.kind,
				delta: 1,
				reason: input.reason,
				balanceAfter: balance,
				actorId: input.userId,
			});
			return { ok: true as const, balance };
		});
	},

	async adminListOrders(input: {
		role?: string | null | undefined;
		status?: OrderStatus | undefined;
		provider?: OrderProvider | undefined;
		query?: string | undefined;
		limit?: number | undefined;
		offset?: number | undefined;
	}) {
		assertAdmin(input.role);
		const search = input.query?.trim();
		const where = and(
			input.status ? eq(billingOrder.status, input.status) : undefined,
			input.provider ? eq(billingOrder.provider, input.provider) : undefined,
			search
				? or(
						ilike(user.email, `%${search}%`),
						ilike(billingOrder.id, `%${search}%`),
						ilike(billingOrder.planName, `%${search}%`),
					)
				: undefined,
		);
		const rows = await db
			.select({ order: billingOrder, buyerEmail: user.email })
			.from(billingOrder)
			.leftJoin(user, eq(user.id, billingOrder.userId))
			.where(where)
			.orderBy(desc(billingOrder.createdAt))
			.limit(input.limit ?? 50)
			.offset(input.offset ?? 0);
		const items = await orderItemsFor(rows.map((row) => row.order));
		return {
			orders: rows.map((row) => {
				// Biaya hanya bisa dihitung untuk Paywuz (tarif QRIS-nya tetap); jalur lain dibiarkan null
				// supaya admin tidak membaca angka karangan.
				const feeIdr = row.order.provider === "paywuz" ? paywuzFeeIdr(row.order.totalIdr) : null;
				return {
					...toOrderDto(row.order, itemsOf(row.order, items)),
					buyerEmail: row.buyerEmail ?? null,
					providerOrderId: row.order.providerOrderId ?? null,
					feeIdr,
					netIdr: feeIdr === null ? null : row.order.totalIdr - feeIdr,
				};
			}),
		};
	},

	async adminOrderProof(input: { role?: string | null | undefined; orderId: string }) {
		assertAdmin(input.role);
		const [order] = await db.select().from(billingOrder).where(eq(billingOrder.id, input.orderId)).limit(1);
		if (!order) throw new ORPCError("NOT_FOUND", { message: "Order tidak ditemukan." });
		if (!order.proofPath) throw new ORPCError("NOT_FOUND", { message: "Pembeli belum mengunggah bukti bayar." });

		// Bukti disimpan sebagai file privat milik pembeli, jadi admin membacanya lewat server: rute /api/uploads
		// menolak siapa pun selain pemilik file, dan tautan langsung dari panel akan selalu 404.
		const file = await getStorageService().read(order.proofPath);
		if (!file) throw new ORPCError("NOT_FOUND", { message: "File bukti tidak ada di penyimpanan." });

		const maxPreviewBytes = 8 * 1024 * 1024;
		if (file.size > maxPreviewBytes) {
			throw new ORPCError("BAD_REQUEST", {
				message:
					"Bukti lebih dari 8 MB dan tidak bisa dipratinjau di panel. Minta pembeli mengirim ulang lewat WhatsApp.",
			});
		}

		const contentType = file.contentType ?? inferContentType(order.proofPath);
		return {
			dataUrl: `data:${contentType};base64,${Buffer.from(file.data).toString("base64")}`,
			contentType,
			fileName: order.proofPath.split("/").pop() ?? "bukti-bayar",
			size: file.size,
		};
	},

	adminVerifyOrder(input: { role?: string | null | undefined; actorId: string; orderId: string }) {
		assertAdmin(input.role);
		return db.transaction(async (tx) => {
			const result = await settleOrderInTx(tx, { orderId: input.orderId, actorId: input.actorId, source: "admin" });
			return toOrderDto(result.order, result.items);
		});
	},

	/**
	 * Dipakai webhook gateway (Midtrans dan Paywuz). Idempoten: notifikasi yang sama datang dua kali tidak
	 * menambah kredit dua kali. Settlement yang telat (pesanan sudah hangus) tetap diterima karena uangnya sudah masuk.
	 */
	settleOrder(input: { orderId: string; transactionId?: string | null | undefined; gateway?: "midtrans" | "paywuz" }) {
		return db.transaction(async (tx) => {
			const result = await settleOrderInTx(tx, {
				orderId: input.orderId,
				actorId: null,
				source: input.gateway ?? "midtrans",
				transactionId: input.transactionId ?? null,
			});
			return { settled: result.settled, order: toOrderDto(result.order, result.items) };
		});
	},

	async adminRejectOrder(input: {
		role?: string | null | undefined;
		actorId: string;
		orderId: string;
		reason: string;
	}) {
		assertAdmin(input.role);
		const [order] = await db.select().from(billingOrder).where(eq(billingOrder.id, input.orderId)).limit(1);
		if (!order) throw new ORPCError("NOT_FOUND", { message: "Order tidak ditemukan." });
		if (order.status === "lunas")
			throw new ORPCError("BAD_REQUEST", {
				message: "Order yang sudah lunas tidak bisa ditolak; pakai koreksi kredit.",
			});

		const [updated] = await db
			.update(billingOrder)
			.set({ status: "ditolak", rejectionReason: input.reason, verifiedBy: input.actorId, verifiedAt: new Date() })
			.where(
				and(eq(billingOrder.id, order.id), inArray(billingOrder.status, ["menunggu_bayar", "menunggu_verifikasi"])),
			)
			.returning();
		if (!updated) {
			throw new ORPCError("BAD_REQUEST", {
				message: "Status pesanan sudah berubah. Muat ulang daftar sebelum menolak.",
			});
		}
		await db.insert(adminAudit).values({
			actorId: input.actorId,
			action: "order.reject",
			targetType: "billing_order",
			targetId: order.id,
			detail: { reason: input.reason },
		});
		// A rejected gateway order must not stay payable: close its QR where it was issued.
		if (order.status === "menunggu_bayar") await closeGatewayTransaction(updated, "ditolak admin");

		if (!updated) throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Order gagal diperbarui." });
		return toOrderDto(updated, await orderItemsOf(db, updated));
	},

	/**
	 * Refund manual: uang dikembalikan di luar sistem (transfer/VA), lalu admin mencatatnya di sini.
	 * Kredit yang sudah masuk ditarik kembali, dan kalau saldo pembeli tidak cukup (sudah terpakai),
	 * refund ditolak supaya saldo tidak jadi minus secara diam-diam.
	 */
	async adminRefundOrder(input: {
		role?: string | null | undefined;
		actorId: string;
		orderId: string;
		reason: string;
	}) {
		assertAdmin(input.role);
		return await db.transaction(async (tx) => {
			await tx.execute(sql`select id from billing_order where id = ${input.orderId} for update`);
			const [order] = await tx.select().from(billingOrder).where(eq(billingOrder.id, input.orderId)).limit(1);
			if (!order) throw new ORPCError("NOT_FOUND", { message: "Order tidak ditemukan." });
			if (order.status !== "lunas") {
				throw new ORPCError("BAD_REQUEST", {
					message: `Order berstatus ${ORDER_STATUS_LABEL[order.status as OrderStatus]}. Hanya pesanan lunas yang bisa direfund.`,
				});
			}

			const items = await orderItemsOf(tx, order);
			const balances = new Map<CreditKind, number>();
			for (const item of items) {
				await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${order.userId}:${item.kind}`}))`);
				const current = await sumCredits(tx, order.userId, item.kind);
				if (current < item.credits) {
					throw new ORPCError("BAD_REQUEST", {
						message: `Saldo ${item.kind} pembeli tinggal ${current}, tidak cukup untuk menarik ${item.credits} kredit. Koreksi kreditnya dulu.`,
					});
				}
				const balanceAfter = current - item.credits;
				balances.set(item.kind, balanceAfter);
				await tx.insert(billingCreditLedger).values({
					userId: order.userId,
					kind: item.kind,
					delta: -item.credits,
					reason: `refund:${order.planCode}`,
					orderId: order.id,
					balanceAfter,
					actorId: input.actorId,
				});
			}

			const [updated] = await tx
				.update(billingOrder)
				.set({
					status: "refund",
					refundReason: input.reason,
					refundedBy: input.actorId,
					refundedAt: new Date(),
				})
				.where(eq(billingOrder.id, order.id))
				.returning();
			if (!updated) throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Order gagal diperbarui." });

			await tx.insert(adminAudit).values({
				actorId: input.actorId,
				action: "order.refund",
				targetType: "billing_order",
				targetId: order.id,
				detail: { reason: input.reason, totalIdr: order.totalIdr, items, balances: Object.fromEntries(balances) },
			});

			return toOrderDto(updated, items);
		});
	},

	async adminListUsers(input: {
		role?: string | null | undefined;
		query?: string | undefined;
		limit?: number | undefined;
	}) {
		assertAdmin(input.role);
		const filter = input.query?.trim()
			? or(ilike(user.email, likeContains(input.query.trim())), ilike(user.name, likeContains(input.query.trim())))
			: undefined;
		const base = db
			.select({
				id: user.id,
				email: user.email,
				name: user.name,
				role: user.role,
				phone: user.phone,
				createdAt: user.createdAt,
			})
			.from(user)
			.orderBy(desc(user.createdAt))
			.limit(input.limit ?? 50);
		const rows = filter ? await base.where(filter) : await base;

		const totals = await ledgerTotalsOf(
			db,
			rows.map((row) => row.id),
		);

		return {
			users: rows.map((row) => {
				const mine = totals.filter((t) => t.userId === row.id);
				return {
					...row,
					role: row.role ?? "user",
					phone: row.phone ?? null,
					balances: {
						application: mine.find((t) => t.kind === "application")?.total ?? 0,
						interview: mine.find((t) => t.kind === "interview")?.total ?? 0,
						coach: mine.find((t) => t.kind === "coach")?.total ?? 0,
					},
				};
			}),
		};
	},

	adminAdjustCredits(input: {
		role?: string | null | undefined;
		actorId: string;
		userId: string;
		kind: CreditKind;
		delta: number;
		reason: string;
	}) {
		assertAdmin(input.role);
		if (input.delta === 0) throw new ORPCError("BAD_REQUEST", { message: "Delta tidak boleh nol." });
		return db.transaction(async (tx) => {
			await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${input.userId}:${input.kind}`}))`);
			const current = await sumCredits(tx, input.userId, input.kind);
			const balanceAfter = current + input.delta;
			if (balanceAfter < 0) throw new ORPCError("BAD_REQUEST", { message: `Saldo tidak cukup (sisa ${current}).` });

			await tx.insert(billingCreditLedger).values({
				userId: input.userId,
				kind: input.kind,
				delta: input.delta,
				reason: input.reason,
				balanceAfter,
				actorId: input.actorId,
			});
			await tx.insert(adminAudit).values({
				actorId: input.actorId,
				action: "credits.adjust",
				targetType: "user",
				targetId: input.userId,
				detail: { kind: input.kind, delta: input.delta, balanceAfter, reason: input.reason },
			});

			const balances = await balancesFor(input.userId);
			return { ok: true as const, balances };
		});
	},

	async adminSummary(role?: string | null | undefined) {
		assertAdmin(role);
		const [userCount] = await db.select({ value: sql<number>`count(*)::int` }).from(user);
		const [paid] = await db
			.select({
				orders: sql<number>`count(*)::int`,
				today: sql<number>`coalesce(sum(case when ${billingOrder.verifiedAt} >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' then ${billingOrder.totalIdr} else 0 end), 0)::int`,
				month: sql<number>`coalesce(sum(case when ${billingOrder.verifiedAt} >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' then ${billingOrder.totalIdr} else 0 end), 0)::int`,
			})
			.from(billingOrder)
			.where(eq(billingOrder.status, "lunas"));
		const [pending] = await db
			.select({ value: sql<number>`count(*)::int` })
			.from(billingOrder)
			.where(eq(billingOrder.status, "menunggu_verifikasi"));

		return {
			users: userCount?.value ?? 0,
			pendingVerification: pending?.value ?? 0,
			revenueTodayIdr: paid?.today ?? 0,
			revenueMonthIdr: paid?.month ?? 0,
			paidOrders: paid?.orders ?? 0,
		};
	},

	/** Job yang dijalankan manual dari panel dicatat di audit supaya hasilnya bisa ditelusuri. */
	async adminLogJob(input: {
		role?: string | null | undefined;
		actorId: string;
		job: string;
		status: string;
		detail: unknown;
	}) {
		assertAdmin(input.role);
		await db.insert(adminAudit).values({
			actorId: input.actorId,
			action: "job.run",
			targetType: "billing_job",
			targetId: input.job,
			detail: { status: input.status, detail: input.detail },
		});
		return { ok: true as const };
	},

	async adminAnalytics(input: { role?: string | null | undefined; days?: number | undefined }) {
		assertAdmin(input.role);
		const days = input.days ?? 30;
		// Hari mengikuti WIB, bukan UTC: pesanan masuk lewat QRIS orang Indonesia, dan pesanan pukul 00.30 WIB
		// tidak seharusnya jatuh ke tanggal kemarin.
		const start = startOfWibDay(new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000));
		const previousStart = new Date(start.getTime() - days * 24 * 60 * 60 * 1000);

		const dailyResult = await db.execute(sql`
			with window_days as (
				select generate_series(
					date_trunc('day', ${start}::timestamptz at time zone 'Asia/Jakarta'),
					date_trunc('day', now() at time zone 'Asia/Jakarta'),
					interval '1 day'
				) as day
			),
			revenue as (
				select date_trunc('day', verified_at at time zone 'Asia/Jakarta') as day,
					count(*)::int as orders,
					coalesce(sum(total_idr), 0)::int as revenue
				from billing_order
				where status = 'lunas' and verified_at >= ${start}::timestamptz
				group by 1
			),
			signups as (
				select date_trunc('day', created_at at time zone 'Asia/Jakarta') as day, count(*)::int as new_users
				from "user"
				where created_at >= ${start}::timestamptz
				group by 1
			)
			select to_char(d.day, 'YYYY-MM-DD') as date,
				coalesce(r.revenue, 0)::int as revenue_idr,
				coalesce(r.orders, 0)::int as orders,
				coalesce(s.new_users, 0)::int as new_users
			from window_days d
			left join revenue r on r.day = d.day
			left join signups s on s.day = d.day
			order by d.day
		`);
		const dailyRows = dailyResult.rows as unknown as Array<{
			date: string;
			revenue_idr: number | string;
			orders: number | string;
			new_users: number | string;
		}>;
		const daily = dailyRows.map((row) => ({
			date: row.date,
			revenueIdr: Number(row.revenue_idr ?? 0),
			orders: Number(row.orders ?? 0),
			newUsers: Number(row.new_users ?? 0),
		}));

		const [previousOrders] = await db
			.select({
				revenueIdr: sql<number>`coalesce(sum(${billingOrder.totalIdr}), 0)::int`,
				orders: sql<number>`count(*)::int`,
			})
			.from(billingOrder)
			.where(
				and(
					eq(billingOrder.status, "lunas"),
					gte(billingOrder.verifiedAt, previousStart),
					lt(billingOrder.verifiedAt, start),
				),
			);
		const [previousUsers] = await db
			.select({ value: sql<number>`count(*)::int` })
			.from(user)
			.where(and(gte(user.createdAt, previousStart), lt(user.createdAt, start)));

		const [userCount] = await db.select({ value: sql<number>`count(*)::int` }).from(user);
		const [paid] = await db
			.select({
				orders: sql<number>`count(*)::int`,
				today: sql<number>`coalesce(sum(case when ${billingOrder.verifiedAt} >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' then ${billingOrder.totalIdr} else 0 end), 0)::int`,
				month: sql<number>`coalesce(sum(case when ${billingOrder.verifiedAt} >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' then ${billingOrder.totalIdr} else 0 end), 0)::int`,
			})
			.from(billingOrder)
			.where(eq(billingOrder.status, "lunas"));
		const [pending] = await db
			.select({ value: sql<number>`count(*)::int` })
			.from(billingOrder)
			.where(eq(billingOrder.status, "menunggu_verifikasi"));

		const statusRows = await db
			.select({ status: billingOrder.status, count: sql<number>`count(*)::int` })
			.from(billingOrder)
			.groupBy(billingOrder.status);
		const statusOrder: OrderStatus[] = ["menunggu_bayar", "menunggu_verifikasi", "lunas", "ditolak", "hangus"];
		const byStatus = statusOrder.map((status) => ({
			status,
			count: Number(statusRows.find((row) => row.status === status)?.count ?? 0),
		}));

		const planRows = await db
			.select({
				planCode: billingOrder.planCode,
				planName: billingOrder.planName,
				orders: sql<number>`count(*)::int`,
				revenueIdr: sql<number>`coalesce(sum(${billingOrder.totalIdr}), 0)::int`,
			})
			.from(billingOrder)
			.where(eq(billingOrder.status, "lunas"))
			.groupBy(billingOrder.planCode, billingOrder.planName);
		const byPlan = planRows
			.map((row) => ({
				planCode: row.planCode,
				planName: row.planName,
				orders: Number(row.orders ?? 0),
				revenueIdr: Number(row.revenueIdr ?? 0),
			}))
			.sort((a, b) => b.revenueIdr - a.revenueIdr);

		// Satu query corong: berapa akun yang sampai ke tiap langkah, bukan sekadar jumlah objek.
		const funnelResult = await db.execute(sql`
			select
				(select count(*)::int from "user") as users,
				(select count(distinct user_id)::int from resume) as with_resume,
				(select count(distinct user_id)::int from application) as with_application,
				(select count(distinct user_id)::int from career_artifact) as with_practice,
				(select count(distinct user_id)::int from billing_order where status = 'lunas') as paid
		`);
		const funnelRow = (funnelResult.rows[0] ?? {}) as Record<string, number | string>;
		const funnel = {
			users: Number(funnelRow.users ?? 0),
			withResume: Number(funnelRow.with_resume ?? 0),
			withApplication: Number(funnelRow.with_application ?? 0),
			withPractice: Number(funnelRow.with_practice ?? 0),
			paid: Number(funnelRow.paid ?? 0),
		};

		const range = daily.reduce(
			(accumulator, item) => ({
				revenueIdr: accumulator.revenueIdr + item.revenueIdr,
				orders: accumulator.orders + item.orders,
				newUsers: accumulator.newUsers + item.newUsers,
			}),
			{ revenueIdr: 0, orders: 0, newUsers: 0 },
		);

		return {
			range: { days, ...range },
			previous: {
				revenueIdr: Number(previousOrders?.revenueIdr ?? 0),
				orders: Number(previousOrders?.orders ?? 0),
				newUsers: Number(previousUsers?.value ?? 0),
			},
			totals: {
				users: Number(userCount?.value ?? 0),
				pendingVerification: Number(pending?.value ?? 0),
				revenueTodayIdr: Number(paid?.today ?? 0),
				revenueMonthIdr: Number(paid?.month ?? 0),
				paidOrders: Number(paid?.orders ?? 0),
			},
			daily,
			byStatus,
			byPlan,
			funnel,
		};
	},

	async adminUpdatePlan(input: {
		role?: string | null | undefined;
		actorId: string;
		code: string;
		name?: string | undefined;
		description?: string | null | undefined;
		priceIdr?: number | undefined;
		compareAtIdr?: number | null | undefined;
		credits?: number | undefined;
		active?: boolean | undefined;
		sortOrder?: number | undefined;
		/** Which credit row `credits` moves on a bundle; the plan's own kind is the default. */
		creditKind?: CreditKind | undefined;
	}) {
		assertAdmin(input.role);
		const patch = {
			...(input.name !== undefined ? { name: input.name } : {}),
			...(input.description !== undefined ? { description: input.description } : {}),
			...(input.priceIdr !== undefined ? { priceIdr: input.priceIdr } : {}),
			...(input.compareAtIdr !== undefined ? { compareAtIdr: input.compareAtIdr } : {}),
			...(input.credits !== undefined ? { credits: input.credits } : {}),
			...(input.active !== undefined ? { active: input.active } : {}),
			...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
		};
		if (Object.keys(patch).length === 0) throw new ORPCError("BAD_REQUEST", { message: "Tidak ada perubahan." });

		const [updated] = await db.transaction(async (tx) => {
			const [plan] = await tx.select().from(billingPlan).where(eq(billingPlan.code, input.code)).for("update");
			if (!plan) throw new ORPCError("NOT_FOUND", { message: "Paket tidak ditemukan." });

			// A credit change has to name a row the plan already gives. A bundle has no single kind of its own
			// ("bundle" is not a credit), and a single-kind plan only gives its own kind.
			const isBundle = plan.kind === "bundle";
			if (input.credits !== undefined && isBundle && input.creditKind === undefined) {
				throw new ORPCError("BAD_REQUEST", { message: "Pilih jenis kredit yang diubah di paket bundel ini." });
			}
			if (input.credits !== undefined && !isBundle && input.creditKind && input.creditKind !== plan.kind) {
				throw new ORPCError("BAD_REQUEST", { message: "Paket ini hanya memberi satu jenis kredit." });
			}

			const [row] = await tx.update(billingPlan).set(patch).where(eq(billingPlan.id, plan.id)).returning();
			if (!row) throw new ORPCError("NOT_FOUND", { message: "Paket tidak ditemukan." });

			// The catalog reads billingPlanItem whenever rows exist, so changing only billingPlan.credits
			// left every plan advertising its old amount. Move the row the admin meant, and leave the other
			// kinds of a bundle alone.
			if (input.credits !== undefined) {
				const kind = input.creditKind ?? (plan.kind as CreditKind);
				const moved = await tx
					.update(billingPlanItem)
					.set({ credits: input.credits })
					.where(and(eq(billingPlanItem.planId, plan.id), eq(billingPlanItem.kind, kind)))
					.returning({ id: billingPlanItem.id });
				if (moved.length === 0) {
					// Editing a bundle never adds a kind it did not give before.
					if (isBundle) {
						throw new ORPCError("BAD_REQUEST", { message: "Paket bundel ini tidak memberi kredit jenis itu." });
					}
					// A single-kind plan with no rows yet gets its first one, so the catalog and the column agree.
					await tx.insert(billingPlanItem).values({ planId: plan.id, kind, credits: input.credits });
				}
			}

			return [row];
		});
		if (!updated) throw new ORPCError("NOT_FOUND", { message: "Paket tidak ditemukan." });

		await db.insert(adminAudit).values({
			actorId: input.actorId,
			action: "plan.update",
			targetType: "billing_plan",
			targetId: updated.id,
			detail: patch,
		});

		const items = await planItemsOf(db, updated);
		return {
			code: updated.code,
			name: updated.name,
			description: updated.description,
			kind: updated.kind as PlanKind,
			priceIdr: updated.priceIdr,
			compareAtIdr: updated.compareAtIdr ?? null,
			credits: updated.credits,
			items,
		};
	},

	async adminExportCsv(role?: string | null | undefined) {
		assertAdmin(role);
		const orders = await db
			.select()
			.from(billingOrder)
			.where(eq(billingOrder.status, "lunas"))
			.orderBy(billingOrder.verifiedAt);
		const header = [
			"tanggal",
			"kode_order",
			"paket",
			"jenis",
			"nominal",
			"kode_unik",
			"total",
			"metode",
			"jalur",
			"biaya_gateway",
			"bersih",
			"diverifikasi_oleh",
		];
		const lines = [header.join(",")];
		for (const order of orders) {
			const fee = order.provider === "paywuz" ? paywuzFeeIdr(order.totalIdr) : null;
			lines.push(
				[
					csvCell((order.verifiedAt ?? order.createdAt).toISOString().slice(0, 10)),
					csvCell(order.id),
					csvCell(order.planName),
					csvCell(order.kind),
					csvCell(order.amountIdr),
					csvCell(order.uniqueCode),
					csvCell(order.totalIdr),
					csvCell(order.paymentMethod),
					csvCell(order.provider),
					csvCell(fee),
					csvCell(fee === null ? null : order.totalIdr - fee),
					csvCell(order.verifiedBy),
				].join(","),
			);
		}
		const total = orders.reduce((sum, order) => sum + order.totalIdr, 0);
		lines.push(["", "", "", "", "", "", csvCell(total), "", "", "", "", "TOTAL"].join(","));
		const stamp = new Date().toISOString().slice(0, 10);
		return { filename: `portofit-transaksi-${stamp}.csv`, csv: lines.join("\n"), rows: orders.length };
	},

	async adminAudit(input: { role?: string | null | undefined; limit?: number | undefined }) {
		assertAdmin(input.role);
		const entries = await db
			.select({
				id: adminAudit.id,
				action: adminAudit.action,
				targetType: adminAudit.targetType,
				targetId: adminAudit.targetId,
				detail: adminAudit.detail,
				createdAt: adminAudit.createdAt,
				actorEmail: user.email,
			})
			.from(adminAudit)
			.leftJoin(user, eq(adminAudit.actorId, user.id))
			.orderBy(desc(adminAudit.createdAt))
			.limit(input.limit ?? 50);
		return { entries };
	},
};
