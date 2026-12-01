import * as pg from "drizzle-orm/pg-core";
import { generateId } from "@reactive-resume/utils/string";
import { user } from "./auth";

/**
 * Paket yang dijual. Bisa diubah dari panel admin tanpa deploy, karena harga dan jumlah kredit disimpan di sini.
 * `kind` menentukan kuota mana yang bertambah saat order diverifikasi. Paket bundel memakai `bundle`
 * dan isinya dibaca dari `billingPlanItem`.
 */
export const billingPlan = pg.pgTable(
	"billing_plan",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		code: pg.text("code").notNull().unique(),
		name: pg.text("name").notNull(),
		description: pg.text("description"),
		// "application" (CV + cover letter per lowongan), "interview" (sesi latihan), "coach" (pesan Coach),
		// atau "bundle" (beberapa jenis kredit sekaligus).
		kind: pg.text("kind").notNull().default("application"),
		priceIdr: pg.integer("price_idr").notNull(),
		// Harga pembanding untuk badge "hemat". Kosong berarti tidak ada badge.
		compareAtIdr: pg.integer("compare_at_idr"),
		credits: pg.integer("credits").notNull().default(1),
		active: pg.boolean("active").notNull().default(true),
		sortOrder: pg.integer("sort_order").notNull().default(0),
		createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		updatedAt: pg
			.timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdateFn(() => new Date()),
	},
	(t) => [pg.index().on(t.active, t.sortOrder)],
);

/**
 * Isi satu paket. Paket satuan punya satu baris; bundel punya beberapa baris dengan jenis berbeda.
 * Katalog dan order menyimpan salinan terpisah supaya riwayat pesanan tidak berubah saat paket diedit.
 */
export const billingPlanItem = pg.pgTable(
	"billing_plan_item",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		planId: pg
			.text("plan_id")
			.notNull()
			.references(() => billingPlan.id, { onDelete: "cascade" }),
		kind: pg.text("kind").notNull(),
		credits: pg.integer("credits").notNull(),
	},
	(t) => [pg.uniqueIndex("billing_plan_item_plan_kind_index").on(t.planId, t.kind), pg.index().on(t.planId)],
);

/**
 * Satu pesanan pelanggan. Harga paket disalin (snapshot) supaya riwayat keuangan tidak berubah kalau harga paket diedit.
 * `uniqueCode` (0-999) ditambahkan ke nominal agar pembayaran mudah dicocokkan di mutasi QRIS.
 */
export const billingOrder = pg.pgTable(
	"billing_order",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		userId: pg
			.text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		planId: pg.text("plan_id").references(() => billingPlan.id, { onDelete: "set null" }),
		planCode: pg.text("plan_code").notNull(),
		planName: pg.text("plan_name").notNull(),
		kind: pg.text("kind").notNull(),
		credits: pg.integer("credits").notNull(),
		amountIdr: pg.integer("amount_idr").notNull(),
		uniqueCode: pg.integer("unique_code").notNull(),
		totalIdr: pg.integer("total_idr").notNull(),
		// menunggu_bayar -> menunggu_verifikasi -> lunas | ditolak
		status: pg.text("status").notNull().default("menunggu_bayar"),
		// qris (unggah bukti di situs) atau wa (bukti dikirim lewat WhatsApp, admin mencatat).
		paymentMethod: pg.text("payment_method").notNull().default("qris"),
		// Jalur pembayaran: 'manual' (QRIS statis + unggah bukti) atau 'midtrans' (QR per pesanan + webhook).
		provider: pg.text("provider").notNull().default("manual"),
		// order_id yang dikirim ke Midtrans. Unik karena Midtrans menolak order_id yang sudah dipakai transaksi lain.
		providerOrderId: pg.text("provider_order_id").unique(),
		providerTxId: pg.text("provider_tx_id"),
		// PNG QR hasil charge, disimpan sendiri supaya popup tidak menaut URL Midtrans.
		qrPath: pg.text("qr_path"),
		// Paywuz mengirim QR dalam bentuk string, bukan gambar; web merendernya sendiri.
		qrString: pg.text("qr_string"),
		// Data pembeli yang diminta Paywuz untuk setiap QRIS (nama, nomor HP; email diambil dari akun).
		buyerName: pg.text("buyer_name"),
		buyerPhone: pg.text("buyer_phone"),
		proofPath: pg.text("proof_path"),
		proofNote: pg.text("proof_note"),
		verifiedBy: pg.text("verified_by").references(() => user.id, { onDelete: "set null" }),
		verifiedAt: pg.timestamp("verified_at", { withTimezone: true }),
		// Batas bayar 30 menit. Diisi saat pesanan dibuat; bukti yang masuk sebelum batas membekukan hitung mundur.
		expiresAt: pg.timestamp("expires_at", { withTimezone: true }),
		rejectionReason: pg.text("rejection_reason"),
		// Refund manual: kredit ditarik kembali, pesanan tidak lagi dihitung sebagai pendapatan.
		refundReason: pg.text("refund_reason"),
		refundedBy: pg.text("refunded_by").references(() => user.id, { onDelete: "set null" }),
		refundedAt: pg.timestamp("refunded_at", { withTimezone: true }),
		createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		updatedAt: pg
			.timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdateFn(() => new Date()),
	},
	(t) => [
		pg.index().on(t.userId, t.createdAt),
		pg.index().on(t.status, t.createdAt),
		pg.index().on(t.status, t.expiresAt),
		pg.index().on(t.provider, t.status),
	],
);

/**
 * Salinan isi paket saat dibeli. Admin membaca baris ini ketika memverifikasi, jadi perubahan
 * katalog setelahnya tidak bisa mengubah kredit yang dijanjikan ke pembeli.
 */
export const billingOrderItem = pg.pgTable(
	"billing_order_item",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		orderId: pg
			.text("order_id")
			.notNull()
			.references(() => billingOrder.id, { onDelete: "cascade" }),
		kind: pg.text("kind").notNull(),
		credits: pg.integer("credits").notNull(),
	},
	(t) => [pg.uniqueIndex("billing_order_item_order_kind_index").on(t.orderId, t.kind), pg.index().on(t.orderId)],
);

/**
 * Buku besar kredit. Saldo dihitung dari `sum(delta)` per pengguna dan jenis, bukan kolom yang ditimpa,
 * supaya setiap perubahan bisa diaudit (termasuk koreksi manual admin).
 */
export const billingCreditLedger = pg.pgTable(
	"billing_credit_ledger",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		userId: pg
			.text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		kind: pg.text("kind").notNull(),
		delta: pg.integer("delta").notNull(),
		reason: pg.text("reason").notNull(),
		orderId: pg.text("order_id").references(() => billingOrder.id, { onDelete: "set null" }),
		balanceAfter: pg.integer("balance_after").notNull(),
		// Pelaku perubahan: pengguna itu sendiri (pemakaian) atau admin (verifikasi, koreksi).
		actorId: pg.text("actor_id").references(() => user.id, { onDelete: "set null" }),
		createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(t) => [pg.index().on(t.userId, t.kind, t.createdAt), pg.index().on(t.orderId)],
);

/**
 * Denyut job terjadwal: penyapu pesanan kedaluwarsa dan rekonsiliasi gateway. Admin membaca baris
 * ini untuk tahu kapan terakhir jalan dan apakah gagal, tanpa menebak dari data pesanan.
 */
export const billingJobRun = pg.pgTable(
	"billing_job_run",
	{
		job: pg.text("job").notNull().primaryKey(),
		status: pg.text("status").notNull(),
		detail: pg.jsonb("detail"),
		lastRunAt: pg.timestamp("last_run_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(t) => [pg.index().on(t.lastRunAt)],
);

/** Jejak tindakan admin: verifikasi, penolakan, koreksi kredit, perubahan paket. */
export const adminAudit = pg.pgTable(
	"admin_audit",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		actorId: pg.text("actor_id").references(() => user.id, { onDelete: "set null" }),
		action: pg.text("action").notNull(),
		targetType: pg.text("target_type").notNull(),
		targetId: pg.text("target_id"),
		detail: pg.jsonb("detail"),
		createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(t) => [pg.index().on(t.createdAt), pg.index().on(t.actorId)],
);

/**
 * Antrean email pesanan: dibuat, pengingat, hangus. Unik per pesanan dan jenis
 * supaya satu titik hanya terkirim sekali walau penyapu berjalan berkali-kali.
 */
export const billingOrderEmail = pg.pgTable(
	"billing_order_email",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		orderId: pg
			.text("order_id")
			.notNull()
			.references(() => billingOrder.id, { onDelete: "cascade" }),
		kind: pg.text("kind").notNull(),
		status: pg.text("status").notNull().default("pending"),
		attempts: pg.integer("attempts").notNull().default(0),
		lastError: pg.text("last_error"),
		createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		sentAt: pg.timestamp("sent_at", { withTimezone: true }),
	},
	(t) => [
		pg.uniqueIndex("billing_order_email_order_kind_index").on(t.orderId, t.kind),
		pg.index().on(t.status, t.createdAt),
	],
);

/**
 * Antrean pemberitahuan admin: satu baris per kejadian yang harus dilihat manusia.
 * Dipakai untuk memberi tahu admin lewat WhatsApp begitu pembeli mengunggah bukti bayar.
 */
export const billingAdminAlert = pg.pgTable(
	"billing_admin_alert",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		orderId: pg
			.text("order_id")
			.notNull()
			.references(() => billingOrder.id, { onDelete: "cascade" }),
		kind: pg.text("kind").notNull(),
		status: pg.text("status").notNull().default("pending"),
		attempts: pg.integer("attempts").notNull().default(0),
		lastError: pg.text("last_error"),
		createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		sentAt: pg.timestamp("sent_at", { withTimezone: true }),
	},
	(t) => [
		pg.uniqueIndex("billing_admin_alert_order_kind_index").on(t.orderId, t.kind),
		pg.index().on(t.status, t.createdAt),
	],
);
