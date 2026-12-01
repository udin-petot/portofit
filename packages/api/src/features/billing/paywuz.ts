import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@reactive-resume/env/server";

/**
 * Paywuz v1: buat transaksi QRIS, baca status, batalkan, dan verifikasi webhook.
 * Modul ini tidak menyentuh database, sama seperti `midtrans.ts`, supaya bisa diuji dengan fetch tiruan.
 */

export type PaywuzStatus = "pending" | "settlement" | "success" | "failed" | "cancelled";

export class PaywuzError extends Error {
	readonly status: number;
	readonly detail: string | null;

	constructor(message: string, status: number, detail: string | null = null) {
		super(message);
		this.name = "PaywuzError";
		this.status = status;
		this.detail = detail;
	}
}

type FetchLike = typeof fetch;

type Config = { apiKey: string; baseUrl: string };

/** Kunci dibaca saat dipanggil, bukan saat modul dimuat, supaya tes tidak bergantung pada isi `.env`. */
function config(overrides: Partial<Config> = {}): Config {
	const apiKey = overrides.apiKey ?? env.PAYWUZ_API_KEY;
	if (!apiKey) throw new PaywuzError("API key Paywuz belum diatur.", 500);
	return { apiKey, baseUrl: (overrides.baseUrl ?? env.PAYWUZ_BASE_URL).replace(/\/+$/, "") };
}

/** Header `X-Paywuz-Signature` berisi `sha256=` + HMAC-SHA256 badan mentah dengan API key sebagai kunci. */
export function computeWebhookSignature(rawBody: string, apiKey: string): string {
	return `sha256=${createHmac("sha256", apiKey).update(rawBody, "utf8").digest("hex")}`;
}

export function verifyWebhookSignature(rawBody: string, header: string, apiKey: string): boolean {
	const expected = Buffer.from(computeWebhookSignature(rawBody, apiKey), "utf8");
	const actual = Buffer.from(header.trim().toLowerCase(), "utf8");
	if (expected.length !== actual.length) return false;
	return timingSafeEqual(expected, actual);
}

/** `settlement` sudah berarti uang diterima; `success` hanya menandai dana masuk saldo merchant. */
export function mapStatus(status: string): "pending" | "lunas" | "ditolak" | null {
	switch (status) {
		case "settlement":
		case "success":
			return "lunas";
		case "failed":
		case "cancelled":
			return "ditolak";
		case "pending":
			return "pending";
		default:
			return null;
	}
}

function readString(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

type TransactionPayload = {
	id?: unknown;
	orderId?: unknown;
	status?: unknown;
	amount?: unknown;
	totalPayment?: unknown;
	paymentNumber?: unknown;
	paymentUrl?: unknown;
	expiresAt?: unknown;
};

export type TransactionResult = {
	id: string | null;
	orderId: string;
	status: PaywuzStatus;
	amount: number | null;
	totalPayment: number | null;
	qrString: string | null;
	paymentUrl: string | null;
	expiresAt: Date | null;
};

function toResult(payload: TransactionPayload, fallbackOrderId: string): TransactionResult {
	const status = readString(payload.status);
	if (!status) throw new PaywuzError("Paywuz tidak mengirim status transaksi.", 502);
	const expiresAt = readString(payload.expiresAt);
	return {
		id: readString(payload.id),
		orderId: readString(payload.orderId) ?? fallbackOrderId,
		status: status as PaywuzStatus,
		amount: typeof payload.amount === "number" ? payload.amount : null,
		totalPayment: typeof payload.totalPayment === "number" ? payload.totalPayment : null,
		qrString: readString(payload.paymentNumber),
		paymentUrl: readString(payload.paymentUrl),
		expiresAt: expiresAt ? new Date(expiresAt) : null,
	};
}

async function request(
	path: string,
	init: { method: "GET" | "POST"; body?: unknown; timeoutMs?: number | undefined },
	options: Partial<Config> & { fetchImpl?: FetchLike },
): Promise<{ payload: Record<string, unknown>; status: number }> {
	const { apiKey, baseUrl } = config(options);
	const fetchImpl = options.fetchImpl ?? fetch;

	let response: Response;
	try {
		response = await fetchImpl(`${baseUrl}${path}`, {
			method: init.method,
			headers: {
				Accept: "application/json",
				Authorization: `Bearer ${apiKey}`,
				...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
			},
			...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
			signal: AbortSignal.timeout(init.timeoutMs ?? 15_000),
		});
	} catch {
		throw new PaywuzError("Paywuz tidak bisa dihubungi.", 0);
	}

	const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
	if (!response.ok || !payload) {
		throw new PaywuzError(
			readString(payload?.message) ?? "Paywuz menolak permintaan.",
			response.status,
			readString(payload?.error),
		);
	}
	return { payload, status: response.status };
}

export type CreateQrisInput = {
	/** orderId kita; Paywuz menolak nilai yang sama dua kali di environment yang sama. */
	orderId: string;
	amountIdr: number;
	customerName: string;
	phone: string;
	email: string;
	/** Sisa waktu bayar dalam menit. Bila kosong, Paywuz memakai defaultnya sendiri (QRIS 60 menit). */
	expiryMinutes?: number;
};

/**
 * Membuat transaksi QRIS. `feeByMerchant: true` dipakai supaya pembeli membayar persis harga paket
 * dan biaya gateway diserap merchant — tanpa itu QR menampilkan nominal lain dari yang tertulis di pesanan.
 */
export async function createQrisTransaction(
	input: CreateQrisInput,
	options: Partial<Config> & { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<TransactionResult> {
	const { payload, status } = await request(
		"/transactions",
		{
			method: "POST",
			body: {
				orderId: input.orderId,
				amount: input.amountIdr,
				paymentMethod: "QRIS",
				feeByMerchant: true,
				// Batas bayar tidak dikirim: Paywuz yang menentukan (QRIS 60 menit) dan mengirimnya
				// kembali sebagai `expiresAt`, jadi hitung mundur di popup memakai angka provider.
				...(input.expiryMinutes === undefined ? {} : { expiryMinutes: input.expiryMinutes }),
				metadata: { customerName: input.customerName, phone: input.phone, email: input.email },
			},
			timeoutMs: options.timeoutMs,
		},
		options,
	);

	const data = (payload.data ?? payload) as TransactionPayload;
	const result = toResult(data, input.orderId);
	// 201 transaksi baru; 200 berarti Paywuz mengembalikan transaksi yang sudah ada untuk orderId ini.
	if (status !== 201 && status !== 200) {
		throw new PaywuzError(`Transaksi QRIS tidak dibuat (status ${result.status}).`, status);
	}
	if (result.status !== "pending") {
		throw new PaywuzError(`Transaksi QRIS tidak menunggu bayar (status ${result.status}).`, status);
	}
	return result;
}

export async function getTransactionStatus(
	orderId: string,
	options: Partial<Config> & { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<TransactionResult> {
	const { payload } = await request(
		`/transactions/${encodeURIComponent(orderId)}`,
		{ method: "GET", timeoutMs: options.timeoutMs },
		options,
	);
	return toResult((payload.data ?? payload) as TransactionPayload, orderId);
}

export async function cancelTransaction(
	orderId: string,
	options: Partial<Config> & { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<void> {
	const { payload } = await request(
		`/transactions/${encodeURIComponent(orderId)}/cancel`,
		{ method: "POST", timeoutMs: options.timeoutMs },
		options,
	);
	const status = readString(((payload.data ?? payload) as TransactionPayload).status);
	if (status !== "cancelled") throw new PaywuzError("Transaksi gagal dibatalkan.", 502, status);
}

/**
 * Biaya QRIS yang diserap merchant: Rp290 tetap + 0,7%. Dipakai admin untuk membaca bersih per
 * pesanan; angka sebenarnya tetap yang dikirim webhook (`amount`), ini hanya perkiraan tampilan.
 */
export function paywuzFeeIdr(totalIdr: number): number {
	return 290 + Math.round((totalIdr * 70) / 10_000);
}
