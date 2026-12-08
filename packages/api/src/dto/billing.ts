import z from "zod";

export const creditKindSchema = z
	.enum(["application", "interview", "coach"])
	.describe("Jenis kredit yang bisa dipakai: per lamaran, per sesi wawancara, atau per pesan Asisten AI.");
export const planKindSchema = z
	.enum(["application", "interview", "coach", "bundle"])
	.describe("Jenis paket. Bundle berisi beberapa jenis kredit dan dibaca dari daftar item.");
export const planItemSchema = z.object({
	kind: creditKindSchema,
	credits: z.number().int().positive().describe("Jumlah kredit untuk jenis ini."),
});
export const orderStatusSchema = z
	.enum(["menunggu_bayar", "menunggu_verifikasi", "lunas", "ditolak", "hangus", "refund"])
	.describe("Tahap pesanan: dibuat, bukti diunggah, diverifikasi admin, ditolak, atau dananya dikembalikan.");
export const paymentMethodSchema = z
	.enum(["qris", "wa"])
	.describe("qris: bukti diunggah di situs. wa: bukti dikirim lewat WhatsApp lalu dicatat admin.");
export const orderProviderSchema = z
	.enum(["manual", "midtrans", "paywuz"])
	.describe("manual: QRIS statis dan bukti diunggah pembeli. midtrans/paywuz: QR per pesanan, kredit otomatis.");

export const planOutputSchema = z.object({
	code: z.string().describe("Kode paket yang dipakai saat membuat order."),
	name: z.string(),
	description: z.string().nullable(),
	kind: planKindSchema,
	priceIdr: z.number().int().describe("Harga paket dalam rupiah, belum termasuk kode unik."),
	compareAtIdr: z.number().int().nullable().describe("Harga pembanding untuk badge hemat; kosong bila tidak ada."),
	credits: z.number().int().describe("Jumlah kredit yang bertambah setelah order diverifikasi."),
	items: z.array(planItemSchema).describe("Rincian kredit per jenis; paket satuan berisi satu baris."),
});

export const orderOutputSchema = z.object({
	id: z.string(),
	planCode: z.string(),
	planName: z.string(),
	kind: planKindSchema,
	credits: z.number().int(),
	items: z.array(planItemSchema).describe("Salinan isi paket saat order dibuat."),
	amountIdr: z.number().int().describe("Harga paket yang di-snapshot saat order dibuat."),
	uniqueCode: z.number().int().describe("Kode 0–999 yang ditambahkan ke nominal agar mudah dicocokkan di mutasi."),
	totalIdr: z.number().int().describe("Nominal yang harus dibayar: harga paket ditambah kode unik."),
	status: orderStatusSchema,
	paymentMethod: paymentMethodSchema,
	provider: orderProviderSchema,
	qrString: z.string().nullable().describe("Payload QRIS mentah untuk provider yang mengirim string, bukan gambar."),
	buyerName: z.string().nullable().describe("Nama pembeli yang dikirim ke gateway, bila ada."),
	buyerPhone: z.string().nullable().describe("Nomor HP pembeli yang dikirim ke gateway, bila ada."),
	proofPath: z.string().nullable(),
	proofNote: z.string().nullable(),
	rejectionReason: z.string().nullable(),
	refundReason: z.string().nullable().describe("Alasan refund manual, bila dananya sudah dikembalikan."),
	refundedAt: z.date().nullable().describe("Waktu refund dicatat admin."),
	createdAt: z.date(),
	verifiedAt: z.date().nullable(),
	expiresAt: z.date().nullable().describe("Batas bayar; kosong untuk pesanan yang dibuat sebelum batas waktu berlaku."),
});

export const adminOrderOutputSchema = orderOutputSchema.extend({
	buyerEmail: z.string().nullable().describe("Email pembeli, supaya admin tahu siapa yang membayar."),
	providerOrderId: z
		.string()
		.nullable()
		.describe("Order id yang dikirim ke gateway; dipakai mencocokkan di dashboard provider."),
	feeIdr: z
		.number()
		.int()
		.nullable()
		.describe("Perkiraan biaya gateway yang diserap merchant; null untuk pesanan manual."),
	netIdr: z.number().int().nullable().describe("Perkiraan uang bersih setelah biaya; null untuk pesanan manual."),
});

export const balancesOutputSchema = z.object({
	application: z.number().int().describe("Sisa kredit untuk CV + cover letter per lamaran."),
	interview: z.number().int().describe("Sisa kredit untuk sesi latihan wawancara."),
	coach: z.number().int().describe("Sisa pesan Coach berbayar."),
});

export const buyerProfileOutputSchema = z.object({
	name: z.string().nullable().describe("Nama di akun, dipakai sebagai data pembeli QRIS."),
	phone: z.string().nullable().describe("Nomor HP tersimpan; kosong berarti perlu diminta sekali saat membeli."),
});

export const billingDto = {
	listPlans: { output: z.object({ plans: z.array(planOutputSchema), gateway: orderProviderSchema }) },
	balances: { output: balancesOutputSchema },
	buyer: {
		output: buyerProfileOutputSchema,
		update: {
			input: z.object({
				phone: z
					.string()
					.trim()
					.regex(/^(?:08\d{7,12}|62\d{8,13}|\+62\d{8,13})$/, "Nomor HP harus 08xx, 62xx, atau +62."),
			}),
			output: buyerProfileOutputSchema,
		},
	},
	listMyOrders: {
		input: z.object({
			limit: z.number().int().min(1).max(100).optional().describe("Jumlah order terakhir yang diambil (default 20)."),
		}),
		output: z.object({ orders: z.array(orderOutputSchema) }),
	},
	createOrder: {
		input: z.object({
			planCode: z.string().min(1).max(64).describe("Kode paket dari daftar paket aktif."),
			buyerName: z.string().trim().min(2).max(100).optional().describe("Nama pembeli untuk QRIS gateway."),
			buyerPhone: z
				.string()
				.trim()
				.regex(/^(?:08\d{7,12}|62\d{8,13}|\+62\d{8,13})$/, "Nomor HP harus 08xx, 62xx, atau +62.")
				.optional()
				.describe("Nomor HP pembeli; Paywuz menolaknya kalau kosong."),
		}),
		output: orderOutputSchema,
	},
	activeOrder: {
		output: z.object({
			order: orderOutputSchema.nullable().describe("Pesanan yang masih menunggu bayar dan paling cepat kedaluwarsa."),
		}),
	},
	orderStatus: {
		input: z.object({ orderId: z.string().min(1) }),
		output: z.object({
			order: orderOutputSchema,
			invoiceId: z.string().nullable().describe("Id invoice bila pesanan sudah lunas."),
			invoiceNumber: z.string().nullable().describe("Nomor invoice bila pesanan sudah lunas."),
			balances: balancesOutputSchema,
		}),
	},
	cancelOrder: {
		input: z.object({ orderId: z.string().min(1) }),
		output: orderOutputSchema,
	},
	attachProof: {
		input: z.object({
			orderId: z.string().min(1),
			proofPath: z
				.string()
				.min(1)
				.max(512)
				.describe("Path hasil unggah lewat endpoint storage. Harus foto JPG atau PNG, PDF ditolak."),
			note: z.string().max(500).optional().describe("Catatan pengirim, mis. nama pemilik rekening."),
			paymentMethod: paymentMethodSchema
				.optional()
				.describe("Default qris. Pakai wa bila bukti dikirim lewat WhatsApp."),
		}),
		output: orderOutputSchema,
	},
	ledger: {
		input: z.object({
			limit: z.number().int().min(1).max(100).optional().describe("Jumlah baris terakhir (default 30)."),
		}),
		output: z.object({
			entries: z.array(
				z.object({
					id: z.string(),
					kind: creditKindSchema,
					delta: z.number().int().describe("+1 saat kredit masuk, -1 saat dipakai."),
					reason: z.string(),
					balanceAfter: z.number().int(),
					orderId: z.string().nullable(),
					createdAt: z.date(),
				}),
			),
		}),
	},
	adminListOrders: {
		input: z.object({
			status: orderStatusSchema.optional(),
			provider: z.enum(["manual", "midtrans", "paywuz"]).optional(),
			query: z.string().max(120).optional().describe("Cari email pembeli, kode pesanan, atau nama paket."),
			limit: z.number().int().min(1).max(200).optional(),
			offset: z.number().int().min(0).optional(),
		}),
		output: z.object({ orders: z.array(adminOrderOutputSchema) }),
	},
	adminOrderProof: {
		input: z.object({ orderId: z.string().min(1) }),
		output: z.object({
			dataUrl: z.string().describe("Bukti bayar sebagai data URL, siap dipasang di <img> atau tautan unduh."),
			contentType: z.string(),
			fileName: z.string(),
			size: z.number().int().describe("Ukuran file bukti dalam byte."),
		}),
	},
	adminVerifyOrder: {
		input: z.object({ orderId: z.string().min(1) }),
		output: orderOutputSchema,
	},
	adminRejectOrder: {
		input: z.object({ orderId: z.string().min(1), reason: z.string().min(3).max(500) }),
		output: orderOutputSchema,
	},
	adminRefundOrder: {
		input: z.object({
			orderId: z.string().min(1),
			reason: z.string().min(3).max(500).describe("Alasan refund yang tercatat di audit dan riwayat pembeli."),
		}),
		output: orderOutputSchema,
	},
	adminUserLedger: {
		input: z.object({
			userId: z.string().min(1),
			limit: z.number().int().min(1).max(100).optional(),
		}),
		output: z.object({
			entries: z.array(
				z.object({
					id: z.string(),
					kind: creditKindSchema,
					delta: z.number().int(),
					reason: z.string(),
					balanceAfter: z.number().int(),
					orderId: z.string().nullable(),
					createdAt: z.date(),
				}),
			),
		}),
	},
	adminListUsers: {
		input: z.object({ query: z.string().max(120).optional(), limit: z.number().int().min(1).max(200).optional() }),
		output: z.object({
			users: z.array(
				z.object({
					id: z.string(),
					email: z.string(),
					name: z.string(),
					role: z.string(),
					phone: z.string().nullable().describe("Nomor HP tersimpan; dipakai QRIS gateway saat membeli."),
					createdAt: z.date(),
					balances: balancesOutputSchema,
				}),
			),
		}),
	},
	adminAdjustCredits: {
		input: z.object({
			userId: z.string().min(1),
			kind: creditKindSchema,
			delta: z
				.number()
				.int()
				.min(-1000)
				.max(1000)
				.refine((value) => value !== 0, "Delta tidak boleh nol."),
			reason: z.string().min(3).max(200),
		}),
		output: z.object({ ok: z.literal(true), balances: balancesOutputSchema }),
	},
	adminSummary: {
		output: z.object({
			users: z.number().int(),
			pendingVerification: z.number().int(),
			revenueTodayIdr: z.number().int(),
			revenueMonthIdr: z.number().int(),
			paidOrders: z.number().int(),
		}),
	},
	adminJobs: {
		output: z.object({
			schedulerEnabled: z.boolean().describe("Job berjalan sendiri di dalam proses server ini."),
			intervalMinutes: z.number().int(),
			jobs: z.array(
				z.object({
					job: z.enum(["expiry", "reconcile"]),
					status: z.enum(["sukses", "gagal"]),
					detail: z.unknown().nullable(),
					lastRunAt: z.date(),
				}),
			),
		}),
	},
	adminRunJob: {
		input: z.object({
			job: z
				.enum(["expiry", "reconcile"])
				.describe("Job yang dijalankan sekarang: penyapu kedaluwarsa atau rekonsiliasi gateway."),
		}),
		output: z.object({
			job: z.enum(["expiry", "reconcile"]),
			status: z.enum(["sukses", "gagal"]),
			detail: z.unknown().nullable(),
		}),
	},
	adminAnalytics: {
		input: z.object({
			days: z.number().int().min(7).max(90).default(30).describe("Panjang jendela grafik, dalam hari."),
		}),
		output: z.object({
			range: z.object({
				days: z.number().int(),
				revenueIdr: z.number().int(),
				orders: z.number().int(),
				newUsers: z.number().int(),
			}),
			previous: z.object({
				revenueIdr: z.number().int(),
				orders: z.number().int(),
				newUsers: z.number().int(),
			}),
			totals: z.object({
				users: z.number().int(),
				pendingVerification: z.number().int(),
				revenueTodayIdr: z.number().int(),
				revenueMonthIdr: z.number().int(),
				paidOrders: z.number().int(),
			}),
			daily: z.array(
				z.object({
					date: z.string().describe("Tanggal UTC dalam bentuk YYYY-MM-DD."),
					revenueIdr: z.number().int(),
					orders: z.number().int(),
					newUsers: z.number().int(),
				}),
			),
			byStatus: z.array(z.object({ status: orderStatusSchema, count: z.number().int() })),
			byPlan: z.array(
				z.object({
					planCode: z.string(),
					planName: z.string(),
					orders: z.number().int(),
					revenueIdr: z.number().int(),
				}),
			),
			funnel: z.object({
				users: z.number().int(),
				withResume: z.number().int(),
				withApplication: z.number().int(),
				withPractice: z.number().int(),
				paid: z.number().int(),
			}),
		}),
	},
	adminUpdatePlan: {
		input: z.object({
			code: z.string().min(1).max(64),
			name: z.string().min(1).max(120).optional(),
			description: z.string().max(500).nullable().optional(),
			priceIdr: z.number().int().min(1, "Harga harus lebih dari nol.").max(10_000_000).optional(),
			compareAtIdr: z.number().int().min(0).max(10_000_000).nullable().optional(),
			credits: z.number().int().min(1).max(1000).optional(),
			creditKind: z
				.enum(["application", "interview", "coach"])
				.optional()
				.describe(
					"Which credit row `credits` changes. Required on a bundle, and must be a kind the bundle already gives; a single-kind plan only accepts its own kind.",
				),
			active: z.boolean().optional(),
			sortOrder: z.number().int().min(0).max(999).optional(),
		}),
		output: planOutputSchema,
	},
	adminExportCsv: {
		output: z.object({
			filename: z.string(),
			csv: z.string().describe("Isi CSV transaksi lunas, siap dibuka di Excel."),
			rows: z.number().int(),
		}),
	},
	adminAudit: {
		input: z.object({ limit: z.number().int().min(1).max(200).optional() }),
		output: z.object({
			entries: z.array(
				z.object({
					id: z.string(),
					action: z.string(),
					targetType: z.string(),
					targetId: z.string().nullable(),
					detail: z.unknown().nullable(),
					createdAt: z.date(),
					actorEmail: z.string().nullable(),
				}),
			),
		}),
	},
};
