import { describe, expect, it, vi } from "vitest";
import {
	chargeQris,
	computeSignature,
	expireTransaction,
	fetchQrImage,
	formatGrossAmount,
	formatOrderTime,
	getStatus,
	mapStatus,
	MidtransError,
	verifySignature,
} from "./midtrans";

const SERVER_KEY = "SB-Mid-server-test";
const SIGNATURE_SECRET = "sandbox-signature-secret";

/** Vektor dihitung di luar implementasi: sha512("order-1" + "200" + "5000.00" + secret). */
const EXPECTED_SIGNATURE =
	"8e8cd85f80a2ef8154012fb4720c0854b44083dc479c9e01851e891c34ccf4f216fc38be33e64bd529faa62236103ec65191ae810a3db737abf5e956e153778b";

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function chargeBody() {
	return {
		providerOrderId: "PF-0192f0aa-1111-7222-8333-444455556666",
		amountIdr: 5000,
		planName: "Resume + Surat Lamaran per Lamaran",
		createdAt: new Date("2026-11-24T06:30:00.000Z"),
		expiresAt: new Date("2026-11-24T07:00:00.000Z"),
	};
}

describe("signature notifikasi", () => {
	it("merangkai order_id, status_code, gross_amount, dan Signature Secret Key tanpa pemisah", () => {
		expect(
			computeSignature({
				orderId: "order-1",
				statusCode: "200",
				grossAmount: "5000.00",
				signatureSecret: SIGNATURE_SECRET,
			}),
		).toBe(EXPECTED_SIGNATURE);
	});

	it("menerima tanda tangan yang cocok", () => {
		expect(
			verifySignature({
				orderId: "order-1",
				statusCode: "200",
				grossAmount: "5000.00",
				signatureSecret: SIGNATURE_SECRET,
				signatureKey: EXPECTED_SIGNATURE,
			}),
		).toBe(true);
	});

	it("menolak nominal yang diubah walau seluruh field lain sama", () => {
		expect(
			verifySignature({
				orderId: "order-1",
				statusCode: "200",
				grossAmount: "1000.00",
				signatureSecret: SIGNATURE_SECRET,
				signatureKey: EXPECTED_SIGNATURE,
			}),
		).toBe(false);
	});

	it("menolak nilai yang kosong atau pendek tanpa melempar", () => {
		expect(
			verifySignature({
				orderId: "order-1",
				statusCode: "200",
				grossAmount: "5000.00",
				signatureSecret: SIGNATURE_SECRET,
				signatureKey: "",
			}),
		).toBe(false);
	});
});

describe("pemetaan status", () => {
	it("menyamakan settlement dan capture menjadi lunas", () => {
		expect(mapStatus("settlement")).toBe("lunas");
		expect(mapStatus("capture")).toBe("lunas");
	});

	it("membedakan hangus dari ditolak", () => {
		expect(mapStatus("expire")).toBe("hangus");
		expect(mapStatus("deny")).toBe("ditolak");
		expect(mapStatus("cancel")).toBe("ditolak");
		expect(mapStatus("failure")).toBe("ditolak");
	});

	it("mengembalikan null untuk status yang tidak dikenal", () => {
		expect(mapStatus("refund")).toBeNull();
		expect(mapStatus("")).toBeNull();
	});
});

describe("format waktu dan nominal", () => {
	it("menggeser waktu UTC ke +0700 sesuai yang diminta Midtrans", () => {
		expect(formatOrderTime(new Date("2026-11-24T06:30:00.000Z"))).toBe("2026-11-24 13:30:00 +0700");
	});

	it("menulis malam hari sebagai tanggal WIB yang sudah berganti", () => {
		expect(formatOrderTime(new Date("2026-11-24T17:05:09.000Z"))).toBe("2026-11-25 00:05:09 +0700");
	});

	it("menambahkan dua desimal pada nominal", () => {
		expect(formatGrossAmount(5000)).toBe("5000.00");
		expect(formatGrossAmount(49000)).toBe("49000.00");
	});
});

describe("charge QRIS", () => {
	it("mengirim nominal pas, batas waktu 30 menit, dan memilih QR berbingkai ASPI", async () => {
		const fetchImpl = vi.fn(async () => {
			return jsonResponse({
				status_code: "201",
				transaction_id: "tx-1",
				transaction_status: "pending",
				qr_string: "00020101021226...",
				actions: [
					{ name: "generate-qr-code", url: "https://api.midtrans.com/v2/qris/tx-1/qr-code" },
					{ name: "generate-qr-code-v2", url: "https://api.midtrans.com/v4/qris/tx-1/qr-code" },
				],
			});
		});

		const result = await chargeQris(chargeBody(), {
			fetchImpl: fetchImpl as unknown as typeof fetch,
			serverKey: SERVER_KEY,
			mode: "sandbox",
		});

		expect(result.transactionId).toBe("tx-1");
		expect(result.qrImageUrl).toBe("https://api.midtrans.com/v4/qris/tx-1/qr-code");
		expect(result.status).toBe("pending");

		const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe("https://api.sandbox.midtrans.com/v2/charge");
		const body = JSON.parse(String(init.body)) as {
			payment_type: string;
			transaction_details: { order_id: string; gross_amount: number };
			qris: { acquirer: string };
			custom_expiry: { order_time: string; expiry_duration: number; unit: string };
		};
		expect(body.payment_type).toBe("qris");
		expect(body.qris).toEqual({ acquirer: "airpay shopee" });
		expect(body.transaction_details).toEqual({
			order_id: "PF-0192f0aa-1111-7222-8333-444455556666",
			gross_amount: 5000,
		});
		expect(body.custom_expiry).toEqual({
			order_time: "2026-11-24 13:30:00 +0700",
			expiry_duration: 30,
			unit: "minute",
		});
		expect((init.headers as Record<string, string>).Authorization).toBe(
			`Basic ${Buffer.from(`${SERVER_KEY}:`).toString("base64")}`,
		);
	});

	it("bisa memakai acquirer lain lewat opsi", async () => {
		const fetchImpl = vi.fn(async () =>
			jsonResponse({ status_code: "201", transaction_id: "tx-1", transaction_status: "pending", actions: [] }),
		);

		await chargeQris(chargeBody(), {
			fetchImpl: fetchImpl as unknown as typeof fetch,
			serverKey: SERVER_KEY,
			mode: "sandbox",
			acquirer: "gopay",
		});

		const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
		const body = JSON.parse(String(init.body)) as { qris: { acquirer: string } };
		expect(body.qris).toEqual({ acquirer: "gopay" });
	});

	it("melempar MidtransError saat transaksi tidak berstatus pending", async () => {
		const fetchImpl = vi.fn(async () =>
			jsonResponse({ status_code: "406", transaction_status: "deny", status_message: "denied" }),
		);

		await expect(
			chargeQris(chargeBody(), {
				fetchImpl: fetchImpl as unknown as typeof fetch,
				serverKey: SERVER_KEY,
				mode: "sandbox",
			}),
		).rejects.toBeInstanceOf(MidtransError);
	});

	it("melempar MidtransError saat jaringan mati, bukan error acak", async () => {
		const fetchImpl = vi.fn(async () => {
			throw new Error("ECONNREFUSED");
		});

		await expect(
			chargeQris(chargeBody(), {
				fetchImpl: fetchImpl as unknown as typeof fetch,
				serverKey: SERVER_KEY,
				mode: "sandbox",
			}),
		).rejects.toMatchObject({ name: "MidtransError", status: 0 });
	});
});

describe("status dan expire", () => {
	it("membaca status dari endpoint /status", async () => {
		const fetchImpl = vi.fn(async () =>
			jsonResponse({ transaction_status: "settlement", transaction_id: "tx-1", gross_amount: "5000.00" }),
		);

		const result = await getStatus("PF-1", {
			fetchImpl: fetchImpl as unknown as typeof fetch,
			serverKey: SERVER_KEY,
			mode: "sandbox",
		});

		expect(result).toEqual({ status: "settlement", transactionId: "tx-1", grossAmount: "5000.00" });
		expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toBe("https://api.sandbox.midtrans.com/v2/PF-1/status");
	});

	it("melempar saat transaksi gagal ditutup", async () => {
		const fetchImpl = vi.fn(async () => jsonResponse({ status_message: "Transaction cannot be expired" }, 404));

		await expect(
			expireTransaction("PF-1", {
				fetchImpl: fetchImpl as unknown as typeof fetch,
				serverKey: SERVER_KEY,
				mode: "sandbox",
			}),
		).rejects.toBeInstanceOf(MidtransError);
	});
});

describe("unduhan gambar QR", () => {
	const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

	it("menerima PNG bertanda tangan benar", async () => {
		const fetchImpl = vi.fn(async () => new Response(png, { status: 200, headers: { "content-type": "image/png" } }));
		const result = await fetchQrImage("https://api.midtrans.com/v4/qris/tx-1/qr-code", {
			fetchImpl: fetchImpl as unknown as typeof fetch,
			serverKey: SERVER_KEY,
			mode: "sandbox",
		});
		expect(result?.equals(png)).toBe(true);
	});

	it("menolak HTML yang dikirim balik saat kunci salah", async () => {
		const fetchImpl = vi.fn(async () => new Response("<html>unauthorized</html>", { status: 200 }));
		const result = await fetchQrImage("https://api.midtrans.com/v4/qris/tx-1/qr-code", {
			fetchImpl: fetchImpl as unknown as typeof fetch,
			serverKey: SERVER_KEY,
			mode: "sandbox",
		});
		expect(result).toBeNull();
	});

	it("mengembalikan null saat permintaan gagal", async () => {
		const fetchImpl = vi.fn(async () => new Response("nope", { status: 401 }));
		const result = await fetchQrImage("https://api.midtrans.com/v4/qris/tx-1/qr-code", {
			fetchImpl: fetchImpl as unknown as typeof fetch,
			serverKey: SERVER_KEY,
			mode: "sandbox",
		});
		expect(result).toBeNull();
	});
});
