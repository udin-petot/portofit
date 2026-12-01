import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@reactive-resume/env/server";

/**
 * Midtrans Core API untuk QRIS: charge satu pesanan, baca statusnya, dan verifikasi notifikasi.
 * Modul ini sengaja tidak menyentuh database, supaya kebijakannya bisa diuji dengan fetch tiruan
 * tanpa Postgres — pola yang sama dengan `expiry.ts` dan `sweep.ts`.
 */

export type MidtransMode = "sandbox" | "production";

const BASE_URL: Record<MidtransMode, string> = {
	sandbox: "https://api.sandbox.midtrans.com",
	production: "https://api.midtrans.com",
};

/** Status transaksi seperti yang dikirim Midtrans. */
export type MidtransTransactionStatus = "pending" | "settlement" | "capture" | "expire" | "deny" | "cancel" | "failure";

/** Status pesanan PortoFit yang bisa dituju sebuah notifikasi. */
export type MidtransOrderStatus = "pending" | "lunas" | "hangus" | "ditolak";

export class MidtransError extends Error {
	readonly status: number;
	readonly detail: string | null;

	constructor(message: string, status: number, detail: string | null = null) {
		super(message);
		this.name = "MidtransError";
		this.status = status;
		this.detail = detail;
	}
}

type FetchLike = typeof fetch;

type Config = { serverKey: string; mode: MidtransMode };

/** Kunci dibaca saat dipanggil, bukan saat modul dimuat, supaya tes tidak bergantung pada isi `.env`. */
function config(overrides: Partial<Config> = {}): Config {
	const serverKey = overrides.serverKey ?? env.MIDTRANS_SERVER_KEY;
	if (!serverKey) throw new MidtransError("Server key Midtrans belum diatur.", 500);
	return { serverKey, mode: overrides.mode ?? env.MIDTRANS_MODE };
}

export function midtransAuthHeader(serverKey: string): string {
	// Midtrans memakai Basic auth dengan server key sebagai username dan password kosong.
	return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

export type SignatureInput = {
	orderId: string;
	statusCode: string;
	grossAmount: string;
	signatureSecret: string;
};

/** `order_id + status_code + gross_amount + SignatureSecretKey`, dirangkai tanpa pemisah. */
export function computeSignature(input: SignatureInput): string {
	return createHash("sha512")
		.update(`${input.orderId}${input.statusCode}${input.grossAmount}${input.signatureSecret}`)
		.digest("hex");
}

/**
 * Sejak 28 Oktober 2026 Midtrans memisahkan Signature Secret Key dari Server Key. Akun lama masih
 * memakai Server Key lamanya, jadi kunci yang salah lolos di satu akun dan gagal di akun lain —
 * karena itu pembandingnya dibuat constant-time dan panjangnya diperiksa lebih dulu.
 */
export function verifySignature(input: SignatureInput & { signatureKey: string }): boolean {
	const expected = Buffer.from(computeSignature(input), "utf8");
	const actual = Buffer.from(input.signatureKey.trim().toLowerCase(), "utf8");
	if (expected.length !== actual.length) return false;
	return timingSafeEqual(expected, actual);
}

/** Notifikasi bisa datang tidak berurutan, jadi pemetaan ini murni dan tidak menyentuh status lama. */
export function mapStatus(transactionStatus: string): MidtransOrderStatus | null {
	switch (transactionStatus) {
		case "settlement":
		case "capture":
			return "lunas";
		case "expire":
			return "hangus";
		case "deny":
		case "cancel":
		case "failure":
			return "ditolak";
		case "pending":
			return "pending";
		default:
			return null;
	}
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function pad(value: number): string {
	return String(value).padStart(2, "0");
}

/** Midtrans meminta `YYYY-MM-DD HH:mm:ss +0700`, sedangkan waktu server disimpan dalam UTC. */
export function formatOrderTime(date: Date): string {
	const wib = new Date(date.getTime() + WIB_OFFSET_MS);
	const day = `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())}`;
	const time = `${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}:${pad(wib.getUTCSeconds())}`;
	return `${day} ${time} +0700`;
}

/** Nominal di notifikasi datang sebagai "5000.00", sedangkan kita menyimpan rupiah bulat. */
export function formatGrossAmount(amountIdr: number): string {
	return amountIdr.toFixed(2);
}

function readString(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

function actionUrl(payload: Record<string, unknown>, names: string[]): string | null {
	const actions = Array.isArray(payload.actions) ? payload.actions : [];
	for (const name of names) {
		for (const action of actions) {
			if (typeof action !== "object" || action === null) continue;
			const entry = action as { name?: unknown; url?: unknown };
			if (entry.name !== name) continue;
			const url = readString(entry.url);
			if (url) return url;
		}
	}
	return null;
}

export type ChargeInput = {
	/** order_id yang kita kirim ke Midtrans; harus unik dan stabil per pesanan. */
	providerOrderId: string;
	amountIdr: number;
	planName: string;
	createdAt: Date;
	expiresAt: Date;
};

export type ChargeResult = {
	transactionId: string | null;
	qrString: string | null;
	qrImageUrl: string | null;
	status: MidtransTransactionStatus;
};

/**
 * Membuat transaksi QRIS. `generate-qr-code-v2` dipilih lebih dulu karena bingkainya sesuai standar
 * ASPI, jadi yang dikenali pembeli adalah QRIS, bukan kotak QR polos.
 */
export async function chargeQris(
	input: ChargeInput,
	options: Partial<Config> & { fetchImpl?: FetchLike; timeoutMs?: number; acquirer?: "gopay" | "airpay shopee" } = {},
): Promise<ChargeResult> {
	const { serverKey, mode } = config(options);
	const fetchImpl = options.fetchImpl ?? fetch;

	const minutesLeft = Math.max(1, Math.ceil((input.expiresAt.getTime() - input.createdAt.getTime()) / 60_000));

	const body = {
		payment_type: "qris",
		transaction_details: { order_id: input.providerOrderId, gross_amount: input.amountIdr },
		item_details: [
			{ id: input.providerOrderId, price: input.amountIdr, quantity: 1, name: input.planName.slice(0, 50) },
		],
		qris: { acquirer: options.acquirer ?? env.MIDTRANS_QRIS_ACQUIRER },
		custom_expiry: {
			order_time: formatOrderTime(input.createdAt),
			expiry_duration: minutesLeft,
			unit: "minute",
		},
	};

	let response: Response;
	try {
		response = await fetchImpl(`${BASE_URL[mode]}/v2/charge`, {
			method: "POST",
			headers: {
				Accept: "application/json",
				"Content-Type": "application/json",
				Authorization: midtransAuthHeader(serverKey),
			},
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
		});
	} catch {
		throw new MidtransError("Midtrans tidak bisa dihubungi.", 0);
	}

	const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
	if (!response.ok || !payload) {
		throw new MidtransError(
			"Midtrans menolak membuat transaksi.",
			response.status,
			readString(payload?.status_message),
		);
	}

	// 201 untuk transaksi baru; 200 dipakai saat Midtrans mengembalikan transaksi yang sudah ada.
	const status = readString(payload.transaction_status) ?? "pending";
	if (status !== "pending") {
		throw new MidtransError(
			`Transaksi QRIS tidak dibuat (status ${status}).`,
			response.status,
			readString(payload.status_message),
		);
	}

	return {
		transactionId: readString(payload.transaction_id),
		qrString: readString(payload.qr_string),
		qrImageUrl: actionUrl(payload, ["generate-qr-code-v2", "generate-qr-code"]),
		status,
	};
}

export type StatusResult = {
	status: MidtransTransactionStatus;
	transactionId: string | null;
	grossAmount: string | null;
};

/** Dipakai cron rekonsiliasi saat notifikasi tidak sampai. */
export async function getStatus(
	providerOrderId: string,
	options: Partial<Config> & { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<StatusResult> {
	const { serverKey, mode } = config(options);
	const fetchImpl = options.fetchImpl ?? fetch;

	let response: Response;
	try {
		response = await fetchImpl(`${BASE_URL[mode]}/v2/${encodeURIComponent(providerOrderId)}/status`, {
			headers: { Accept: "application/json", Authorization: midtransAuthHeader(serverKey) },
			signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
		});
	} catch {
		throw new MidtransError("Midtrans tidak bisa dihubungi.", 0);
	}

	const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
	if (!response.ok || !payload) {
		throw new MidtransError(
			"Status transaksi tidak bisa dibaca.",
			response.status,
			readString(payload?.status_message),
		);
	}

	const status = readString(payload.transaction_status);
	if (!status) throw new MidtransError("Midtrans tidak mengirim status transaksi.", response.status);

	return {
		status: status as MidtransTransactionStatus,
		transactionId: readString(payload.transaction_id),
		grossAmount: readString(payload.gross_amount),
	};
}

/** Menutup transaksi pending di sisi Midtrans; butuh permission "Expire transaction". */
export async function expireTransaction(
	providerOrderId: string,
	options: Partial<Config> & { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<void> {
	const { serverKey, mode } = config(options);
	const fetchImpl = options.fetchImpl ?? fetch;

	let response: Response;
	try {
		response = await fetchImpl(`${BASE_URL[mode]}/v2/${encodeURIComponent(providerOrderId)}/expire`, {
			method: "POST",
			headers: { Accept: "application/json", Authorization: midtransAuthHeader(serverKey) },
			signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
		});
	} catch {
		throw new MidtransError("Midtrans tidak bisa dihubungi.", 0);
	}
	if (!response.ok) {
		const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
		throw new MidtransError("Transaksi gagal ditutup.", response.status, readString(payload?.status_message));
	}
}

const MAX_QR_BYTES = 512 * 1024;

/**
 * Mengambil PNG QR dari URL tindakan Midtrans. Disimpan sendiri karena URL itu bisa menuntut server key,
 * dan karena menautkannya langsung di popup membocorkan ID transaksi ke setiap pembeli.
 */
export async function fetchQrImage(
	url: string,
	options: Partial<Config> & { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<Buffer | null> {
	const { serverKey } = config(options);
	const fetchImpl = options.fetchImpl ?? fetch;

	let response: Response;
	try {
		response = await fetchImpl(url, {
			headers: { Accept: "image/png", Authorization: midtransAuthHeader(serverKey) },
			signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
		});
	} catch {
		return null;
	}
	if (!response.ok) return null;

	const data = Buffer.from(await response.arrayBuffer());
	if (data.byteLength === 0 || data.byteLength > MAX_QR_BYTES) return null;
	// Tanda tangan PNG; Midtrans membalas HTML kalau kuncinya salah atau transaksinya tidak ada.
	if (data.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return null;
	return data;
}
