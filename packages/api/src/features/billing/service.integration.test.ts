import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as tables from "@reactive-resume/db/schema";

// Env harus siap sebelum modul mana pun yang memvalidasinya dimuat.
vi.hoisted(() => {
	process.env.MIDTRANS_ENABLED = "true";
	process.env.MIDTRANS_MODE = "sandbox";
	process.env.MIDTRANS_SERVER_KEY = "synthetic-server-key";
	process.env.MIDTRANS_SIGNATURE_SECRET_KEY = "synthetic-signature-secret";
});

const fixture = vi.hoisted(() => ({
	db: undefined as ReturnType<typeof drizzle> | undefined,
	chargeQris: vi.fn(),
	fetchQrImage: vi.fn(),
	expireTransaction: vi.fn(),
	storageWrite: vi.fn(),
}));

vi.mock("@reactive-resume/db/client", () => ({
	get db() {
		return fixture.db;
	},
}));

vi.mock("../storage/service", async () => {
	const actual = await vi.importActual<typeof import("../storage/service")>("../storage/service");
	return { ...actual, getStorageService: () => ({ write: fixture.storageWrite, read: vi.fn() }) };
});

vi.mock("./midtrans", async () => {
	const actual = await vi.importActual<typeof import("./midtrans")>("./midtrans");
	return {
		...actual,
		chargeQris: fixture.chargeQris,
		fetchQrImage: fixture.fetchQrImage,
		expireTransaction: fixture.expireTransaction,
	};
});

function getDb() {
	if (!fixture.db) throw new Error("Test database is not initialized.");
	return fixture.db;
}

const explicitUrl = process.env.INTEGRATIONS_TEST_DATABASE_URL ?? process.env.COVER_LETTER_TEST_DATABASE_URL;
const databaseUrl =
	explicitUrl ?? (process.env.DATABASE_URL?.includes(":55432") ? process.env.DATABASE_URL : undefined);

const PNG = Buffer.from("89504e470d0a1a0a", "hex");

// Postgres sungguhan, opt-in. Semua tabel dan FK datang dari migrasi yang dikirim, di skema unik.
describe.skipIf(!databaseUrl)("billing service dengan gateway", () => {
	let service: typeof import("./service").billingService;
	let ledgerTotalsOf: typeof import("./service").ledgerTotalsOf;
	let admin: Pool;
	let pool: Pool;
	const schemaName = `billing_test_${randomUUID().replaceAll("-", "")}`;

	beforeAll(async () => {
		admin = new Pool({ connectionString: databaseUrl });
		await admin.query(`CREATE SCHEMA ${schemaName}`);
		pool = new Pool({
			connectionString: databaseUrl,
			max: 1,
			connectionTimeoutMillis: 2000,
			options: `-c search_path=${schemaName}`,
		});
		fixture.db = drizzle({ client: pool });
		const migrations = new URL("../../../../../migrations/", import.meta.url);
		const directories = (await readdir(migrations, { withFileTypes: true }))
			.filter((entry) => entry.isDirectory() && /^\d+_/.test(entry.name))
			.map((entry) => entry.name)
			.sort();
		for (const directory of directories) {
			const file = new URL(`${directory}/migration.sql`, migrations);
			if (!existsSync(file)) continue;
			const migration = await readFile(file, "utf8");
			await pool.query(migration.replaceAll('"public".', ""));
		}
		({ billingService: service, ledgerTotalsOf } = await import("./service"));
	}, 60_000);

	afterAll(async () => {
		await pool?.end();
		await admin?.query(`DROP SCHEMA IF EXISTS ${schemaName} CASCADE`);
		await admin?.end();
	});

	beforeEach(async () => {
		fixture.chargeQris.mockReset().mockResolvedValue({
			transactionId: "tx-1",
			qrString: "00020101021226",
			qrImageUrl: "https://api.sandbox.midtrans.com/v2/qris/tx-1/qr-code",
			status: "pending",
		});
		fixture.fetchQrImage.mockReset().mockResolvedValue(PNG);
		fixture.expireTransaction.mockReset().mockResolvedValue(undefined);
		fixture.storageWrite.mockReset().mockResolvedValue(undefined);

		await pool.query('TRUNCATE "billing_order", "billing_plan", "user" CASCADE');
		await getDb().insert(tables.user).values({
			id: "buyer-1",
			name: "Buyer",
			email: "buyer@example.test",
			username: "buyer",
			displayUsername: "buyer",
		});
		await getDb().insert(tables.billingPlan).values({
			id: "plan-1",
			code: "starter",
			name: "Starter",
			kind: "application",
			priceIdr: 5000,
			credits: 1,
			active: true,
		});
		await getDb().insert(tables.billingPlanItem).values({ planId: "plan-1", kind: "application", credits: 1 });
	});

	it("membuat pesanan QRIS, menyimpan QR, dan memakai nominal pas", async () => {
		const order = await service.createOrder("buyer-1", { planCode: "starter" });

		expect(order.provider).toBe("midtrans");
		expect(order.uniqueCode).toBe(0);
		expect(order.totalIdr).toBe(5000);
		expect(fixture.chargeQris).toHaveBeenCalledExactlyOnceWith({
			providerOrderId: expect.stringMatching(/^PF-/),
			amountIdr: 5000,
			planName: "Starter",
			createdAt: expect.any(Date),
			expiresAt: expect.any(Date),
		});
		expect(fixture.storageWrite).toHaveBeenCalledExactlyOnceWith({
			key: `uploads/buyer-1/billing/qr-${order.id}.png`,
			data: PNG,
			contentType: "image/png",
		});

		const [row] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(row?.providerOrderId).toMatch(/^PF-/);
		expect(row?.providerTxId).toBe("tx-1");
		expect(row?.qrPath).toBe(`uploads/buyer-1/billing/qr-${order.id}.png`);
	});

	it("menolak pesanan saat charge gagal, bukan turun ke jalur manual, dan menutup transaksi yang telanjur dibuat", async () => {
		fixture.fetchQrImage.mockResolvedValue(null);

		await expect(service.createOrder("buyer-1", { planCode: "starter" })).rejects.toMatchObject({
			code: "SERVICE_UNAVAILABLE",
			data: { code: "GATEWAY_UNAVAILABLE" },
		});
		expect(fixture.expireTransaction).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^PF-/));

		const rows = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.userId, "buyer-1"));
		expect(rows).toHaveLength(1);
		const [row] = rows;
		expect(row?.provider).toBe("midtrans");
		expect(row?.uniqueCode).toBe(0);
		expect(row?.status).toBe("hangus");
		expect(row?.rejectionReason).toBe("gateway_gagal");
		expect(row?.qrPath).toBeNull();
		// Tetap disimpan supaya pembayaran yang telanjur masuk masih bisa ditemukan webhook.
		expect(row?.providerOrderId).toMatch(/^PF-/);
		// Pembeli tidak pernah melihat QR-nya, jadi tidak ada email "pesanan dibuat".
		const emails = await getDb()
			.select()
			.from(tables.billingOrderEmail)
			.where(eq(tables.billingOrderEmail.orderId, row?.id ?? ""));
		expect(emails).toHaveLength(0);

		// Mencoba lagi membuat pesanan baru, bukan memakai ulang pesanan yang gagal.
		fixture.fetchQrImage.mockResolvedValue(PNG);
		const retry = await service.createOrder("buyer-1", { planCode: "starter" });
		expect(retry.id).not.toBe(row?.id);
		expect(retry.provider).toBe("midtrans");
	});

	it("memberi kredit sekali saja walau notifikasi settlement datang dua kali", async () => {
		const order = await service.createOrder("buyer-1", { planCode: "starter" });

		const first = await service.settleOrder({ orderId: order.id, transactionId: "tx-1" });
		const second = await service.settleOrder({ orderId: order.id, transactionId: "tx-1" });

		expect(first.settled).toBe(true);
		expect(second.settled).toBe(false);

		const ledger = await getDb()
			.select()
			.from(tables.billingCreditLedger)
			.where(eq(tables.billingCreditLedger.orderId, order.id));
		expect(ledger).toHaveLength(1);
		expect(ledger[0]?.delta).toBe(1);
		expect(ledger[0]?.reason).toBe("purchase:starter");
		expect(ledger[0]?.actorId).toBeNull();

		const invoices = await getDb().select().from(tables.invoice).where(eq(tables.invoice.orderId, order.id));
		expect(invoices).toHaveLength(1);

		const [row] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(row?.status).toBe("lunas");
		expect(row?.verifiedBy).toBeNull();
	});

	it("tidak memberi kredit lagi saat notifikasi lunas datang untuk pesanan yang sudah direfund", async () => {
		await getDb().insert(tables.user).values({
			id: "admin-1",
			name: "Admin",
			email: "admin@example.test",
			username: "admin",
			displayUsername: "admin",
		});
		const order = await service.createOrder("buyer-1", { planCode: "starter" });
		await service.settleOrder({ orderId: order.id, transactionId: "tx-1" });
		await service.adminRefundOrder({ role: "admin", actorId: "admin-1", orderId: order.id, reason: "uang kembali" });

		const replay = await service.settleOrder({ orderId: order.id, transactionId: "tx-1" });

		expect(replay.settled).toBe(false);
		const ledger = await getDb()
			.select()
			.from(tables.billingCreditLedger)
			.where(eq(tables.billingCreditLedger.orderId, order.id));
		expect(ledger.map((entry) => entry.delta).sort((a, b) => a - b)).toEqual([-1, 1]);
		const [row] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(row?.status).toBe("refund");
		const invoices = await getDb().select().from(tables.invoice).where(eq(tables.invoice.orderId, order.id));
		expect(invoices).toHaveLength(1);
		const audit = await getDb().select().from(tables.adminAudit).where(eq(tables.adminAudit.targetId, order.id));
		expect(audit.filter((entry) => entry.action === "order.settle_ignored")).toHaveLength(1);
	});

	it("merekonsiliasi pesanan menunggu bayar lebih dulu, lalu pesanan hangus dalam 24 jam terakhir", async () => {
		const { findReconcilableOrders } = await import("./reconcile-candidates");
		const now = new Date("2026-12-04T12:00:00Z");
		const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60_000);
		const order = (id: string, status: string, provider: string, createdAt: Date, expiresAt: Date) => ({
			id,
			userId: "buyer-1",
			planCode: "starter",
			planName: "Starter",
			kind: "application",
			credits: 1,
			amountIdr: 5000,
			uniqueCode: 0,
			totalIdr: 5000,
			status,
			provider,
			providerOrderId: `PF-${id}`,
			createdAt,
			expiresAt,
		});
		await getDb()
			.insert(tables.billingOrder)
			.values([
				order("late", "hangus", "paywuz", hoursAgo(3), hoursAgo(2)),
				order("waiting", "menunggu_bayar", "paywuz", hoursAgo(0.5), hoursAgo(-0.5)),
				order("too-old", "hangus", "paywuz", hoursAgo(26), hoursAgo(25)),
				order("paid", "lunas", "paywuz", hoursAgo(3), hoursAgo(2)),
				order("refunded", "refund", "paywuz", hoursAgo(3), hoursAgo(2)),
				order("other-gateway", "hangus", "midtrans", hoursAgo(3), hoursAgo(2)),
				order("just-made", "menunggu_bayar", "paywuz", hoursAgo(0), hoursAgo(-1)),
			]);

		const candidates = await findReconcilableOrders("paywuz", now, 20);

		expect(candidates.map((candidate) => candidate.id)).toEqual(["waiting", "late"]);
	});

	it("tetap melunasi pesanan yang ditolak admin bila uangnya ternyata masuk", async () => {
		await getDb().insert(tables.user).values({
			id: "admin-1",
			name: "Admin",
			email: "admin@example.test",
			username: "admin",
			displayUsername: "admin",
		});
		const order = await service.createOrder("buyer-1", { planCode: "starter" });
		await service.adminRejectOrder({ role: "admin", actorId: "admin-1", orderId: order.id, reason: "mencurigakan" });
		// The rejected order's QR is closed at the gateway that issued it.
		const [rejected] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(fixture.expireTransaction).toHaveBeenCalledExactlyOnceWith(rejected?.providerOrderId);

		const result = await service.settleOrder({ orderId: order.id, transactionId: "tx-1" });

		expect(result.settled).toBe(true);
		const [row] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(row?.status).toBe("lunas");
		const audit = await getDb().select().from(tables.adminAudit).where(eq(tables.adminAudit.targetId, order.id));
		const settle = audit.find((entry) => entry.action === "order.settle");
		expect(settle?.detail).toMatchObject({ previousStatus: "ditolak", afterRejection: true });
	});

	it("membatalkan pesanan yang belum dibayar, menutup QR-nya, dan tetap melunasi bila uangnya ternyata masuk", async () => {
		const order = await service.createOrder("buyer-1", { planCode: "starter" });
		const [created] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));

		const cancelled = await service.cancelOrder("buyer-1", order.id);
		const again = await service.cancelOrder("buyer-1", order.id);

		expect(cancelled.status).toBe("hangus");
		expect(again.status).toBe("hangus");
		expect(fixture.expireTransaction).toHaveBeenCalledExactlyOnceWith(created?.providerOrderId);
		const [row] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(row?.status).toBe("hangus");
		expect(row?.expiresAt?.getTime()).toBeLessThanOrEqual(Date.now());

		const late = await service.settleOrder({ orderId: order.id, transactionId: "tx-1" });

		expect(late.settled).toBe(true);
		const [paid] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(paid?.status).toBe("lunas");
	});

	it("tidak membatalkan pesanan milik akun lain atau yang sudah lunas", async () => {
		await getDb().insert(tables.user).values({
			id: "buyer-2",
			name: "Other",
			email: "other@example.test",
			username: "other",
			displayUsername: "other",
		});
		const order = await service.createOrder("buyer-1", { planCode: "starter" });

		await expect(service.cancelOrder("buyer-2", order.id)).rejects.toMatchObject({ code: "NOT_FOUND" });

		await service.settleOrder({ orderId: order.id, transactionId: "tx-1" });

		await expect(service.cancelOrder("buyer-1", order.id)).rejects.toMatchObject({ code: "BAD_REQUEST" });
		const [row] = await getDb().select().from(tables.billingOrder).where(eq(tables.billingOrder.id, order.id));
		expect(row?.status).toBe("lunas");
		expect(fixture.expireTransaction).not.toHaveBeenCalled();
	});

	describe("gateway settlement audit", () => {
		it("names the gateway that actually reported the payment", async () => {
			await getDb().insert(tables.user).values({
				id: "actor-1",
				name: "Admin",
				email: "admin@example.test",
				username: "admin",
				displayUsername: "admin",
				role: "admin",
			});
			const paywuzOrder = await service.createOrder("buyer-1", { planCode: "starter" });
			await service.settleOrder({ orderId: paywuzOrder.id, transactionId: "pw-1", gateway: "paywuz" });

			const [paywuzAudit] = await getDb()
				.select()
				.from(tables.adminAudit)
				.where(eq(tables.adminAudit.targetId, paywuzOrder.id));
			expect(paywuzAudit?.detail).toMatchObject({ source: "paywuz", transactionId: "pw-1" });

			const midtransOrder = await service.createOrder("buyer-1", { planCode: "starter" });
			await service.settleOrder({ orderId: midtransOrder.id, transactionId: "mt-1", gateway: "midtrans" });

			const [midtransAudit] = await getDb()
				.select()
				.from(tables.adminAudit)
				.where(eq(tables.adminAudit.targetId, midtransOrder.id));
			expect(midtransAudit?.detail).toMatchObject({ source: "midtrans" });
		});
	});

	describe("adminUpdatePlan credits", () => {
		beforeEach(async () => {
			// admin_audit.actor_id has a foreign key, so the actor is a real account.
			await getDb().insert(tables.user).values({
				id: "actor-1",
				name: "Admin",
				email: "admin@example.test",
				username: "admin",
				displayUsername: "admin",
				role: "admin",
			});
		});

		const readItems = (planId: string) =>
			getDb()
				.select({ kind: tables.billingPlanItem.kind, credits: tables.billingPlanItem.credits })
				.from(tables.billingPlanItem)
				.where(eq(tables.billingPlanItem.planId, planId));

		it("moves the plan's own credit rows, so the catalog stops advertising the old amount", async () => {
			await service.adminUpdatePlan({ role: "admin", actorId: "actor-1", code: "starter", credits: 4 });

			expect(await readItems("plan-1")).toEqual([{ kind: "application", credits: 4 }]);
			const catalog = await service.listPlans();
			expect(catalog.plans.find((plan) => plan.code === "starter")?.items).toEqual([
				{ kind: "application", credits: 4 },
			]);
		});

		it("changes only the named kind on a bundle and leaves the rest alone", async () => {
			await getDb().insert(tables.billingPlan).values({
				id: "plan-bundle",
				code: "karier-lengkap",
				name: "Karier Lengkap",
				kind: "bundle",
				priceIdr: 50_000,
				credits: 1,
				active: true,
			});
			await getDb()
				.insert(tables.billingPlanItem)
				.values([
					{ id: "b-app", planId: "plan-bundle", kind: "application", credits: 3 },
					{ id: "b-int", planId: "plan-bundle", kind: "interview", credits: 2 },
					{ id: "b-coach", planId: "plan-bundle", kind: "coach", credits: 30 },
				]);

			await service.adminUpdatePlan({
				role: "admin",
				actorId: "actor-1",
				code: "karier-lengkap",
				credits: 5,
				creditKind: "interview",
			});

			expect(await readItems("plan-bundle")).toEqual(
				expect.arrayContaining([
					{ kind: "application", credits: 3 },
					{ kind: "interview", credits: 5 },
					{ kind: "coach", credits: 30 },
				]),
			);
		});

		it("still edits a plan that has no credit rows, the way it always did", async () => {
			await getDb().insert(tables.billingPlan).values({
				id: "plan-legacy",
				code: "legacy",
				name: "Legacy",
				kind: "application",
				priceIdr: 5_000,
				credits: 1,
				active: true,
			});

			const updated = await service.adminUpdatePlan({
				role: "admin",
				actorId: "actor-1",
				code: "legacy",
				credits: 7,
			});

			expect(updated.credits).toBe(7);
			expect(updated.items).toEqual([{ kind: "application", credits: 7 }]);
		});

		describe("refuses a credit change it cannot place", () => {
			beforeEach(async () => {
				await getDb().insert(tables.billingPlan).values({
					id: "plan-pair",
					code: "pasangan",
					name: "Pasangan",
					kind: "bundle",
					priceIdr: 40_000,
					credits: 1,
					active: true,
				});
				await getDb()
					.insert(tables.billingPlanItem)
					.values([
						{ id: "p-app", planId: "plan-pair", kind: "application", credits: 3 },
						{ id: "p-int", planId: "plan-pair", kind: "interview", credits: 2 },
					]);
			});

			const unchanged = [
				{ kind: "application", credits: 3 },
				{ kind: "interview", credits: 2 },
			];

			// Without a kind, a bundle's own kind ("bundle") used to land in the catalog as a credit row.
			it("on a bundle without a kind", async () => {
				await expect(
					service.adminUpdatePlan({ role: "admin", actorId: "actor-1", code: "pasangan", credits: 9 }),
				).rejects.toMatchObject({ code: "BAD_REQUEST" });
				expect(await readItems("plan-pair")).toEqual(expect.arrayContaining(unchanged));
				expect(await readItems("plan-pair")).toHaveLength(2);
			});

			it("on a bundle, for a kind the bundle does not give", async () => {
				await expect(
					service.adminUpdatePlan({
						role: "admin",
						actorId: "actor-1",
						code: "pasangan",
						credits: 9,
						creditKind: "coach",
					}),
				).rejects.toMatchObject({ code: "BAD_REQUEST" });
				expect(await readItems("plan-pair")).toHaveLength(2);
			});

			it("on a single-kind plan, for another kind", async () => {
				await expect(
					service.adminUpdatePlan({
						role: "admin",
						actorId: "actor-1",
						code: "starter",
						credits: 9,
						creditKind: "coach",
					}),
				).rejects.toMatchObject({ code: "BAD_REQUEST" });
				expect(await readItems("plan-1")).toEqual([{ kind: "application", credits: 1 }]);
			});
		});
	});

	describe("adminListUsers", () => {
		const credit = (userId: string, kind: "application" | "interview" | "coach", delta: number) =>
			getDb().insert(tables.billingCreditLedger).values({ userId, kind, delta, reason: "test", balanceAfter: delta });

		it("sums only the users on the page, not the whole ledger", async () => {
			await getDb().insert(tables.user).values({
				id: "buyer-3",
				name: "Third",
				email: "third@example.test",
				username: "third",
				displayUsername: "third",
			});
			await credit("buyer-1", "application", 3);
			await credit("buyer-3", "application", 9);

			const page = await service.adminListUsers({ role: "admin", limit: 1 });

			expect(page.users).toHaveLength(1);
			const [onlyUser] = page.users;
			expect(onlyUser?.id).toBe("buyer-3");
			expect(onlyUser?.balances.application).toBe(9);
			expect(onlyUser?.balances.interview).toBe(0);
		});

		// The page above is right with or without a scope on the ledger query, because the response only
		// carries its own users. This pins the scope itself: totals are read for the ids asked, nothing else.
		it("reads ledger totals only for the users it is given", async () => {
			await getDb().insert(tables.user).values({
				id: "buyer-2",
				name: "Second",
				email: "second@example.test",
				username: "second",
				displayUsername: "second",
			});
			await credit("buyer-1", "application", 3);
			await credit("buyer-1", "coach", 4);
			await credit("buyer-2", "application", 7);

			const totals = await ledgerTotalsOf(getDb(), ["buyer-1"]);

			expect(totals).toHaveLength(2);
			expect(totals).toEqual(
				expect.arrayContaining([
					{ userId: "buyer-1", kind: "application", total: 3 },
					{ userId: "buyer-1", kind: "coach", total: 4 },
				]),
			);
			expect(await ledgerTotalsOf(getDb(), [])).toEqual([]);
		});

		it("treats % and _ in the search term as characters, not wildcards", async () => {
			await getDb().insert(tables.user).values({
				id: "buyer-4",
				name: "Percent 100%",
				email: "percent@example.test",
				username: "percent",
				displayUsername: "percent",
			});

			const percent = await service.adminListUsers({ role: "admin", query: "100%" });
			expect(percent.users.map((user) => user.id)).toEqual(["buyer-4"]);

			// A bare "%" is a literal percent sign now, so it only finds the name that carries one;
			// before the escaping it matched every account.
			const bare = await service.adminListUsers({ role: "admin", query: "%" });
			expect(bare.users.map((user) => user.id)).toEqual(["buyer-4"]);

			// "_" used to match any single character, so "buyer_" matched every "buyer" username.
			const underscore = await service.adminListUsers({ role: "admin", query: "buyer_" });
			expect(underscore.users).toEqual([]);
		});
	});
});
