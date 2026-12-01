import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	env: { PAYWUZ_API_KEY: "pk_sand_test", PAYWUZ_BASE_URL: "https://api.paywuz.test/v1" },
}));

vi.mock("@reactive-resume/env/server", () => ({ env: mocks.env }));

const { computeWebhookSignature, createQrisTransaction, mapStatus, verifyWebhookSignature } = await import("./paywuz");

const KEY = "pk_sand_test";

describe("tanda tangan webhook", () => {
	it("mencocokkan HMAC-SHA256 badan mentah dengan API key", () => {
		const body = '{"orderId":"PF-1","status":"settlement","amount":12000}';
		expect(verifyWebhookSignature(body, computeWebhookSignature(body, KEY), KEY)).toBe(true);
	});

	it("menolak badan yang diubah", () => {
		const signature = computeWebhookSignature('{"amount":12000}', KEY);
		expect(verifyWebhookSignature('{"amount":15000}', signature, KEY)).toBe(false);
	});

	it("menolak tanda tangan dengan kunci lain", () => {
		const body = '{"amount":12000}';
		expect(verifyWebhookSignature(body, computeWebhookSignature(body, "pk_sand_other"), KEY)).toBe(false);
	});
});

describe("pemetaan status", () => {
	it("menghitung settlement dan success sebagai lunas", () => {
		expect(mapStatus("settlement")).toBe("lunas");
		expect(mapStatus("success")).toBe("lunas");
	});

	it("menutup pesanan pada failed dan cancelled", () => {
		expect(mapStatus("failed")).toBe("ditolak");
		expect(mapStatus("cancelled")).toBe("ditolak");
	});

	it("tidak mengubah apa pun untuk status tak dikenal", () => {
		expect(mapStatus("refund")).toBeNull();
	});
});

describe("membuat transaksi QRIS", () => {
	it("mengirim QRIS dengan biaya ditanggung merchant dan data pembeli", async () => {
		const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => {
			const body = JSON.parse(String(init.body));
			expect(body).toMatchObject({
				orderId: "PF-1",
				amount: 12000,
				paymentMethod: "QRIS",
				feeByMerchant: true,
				metadata: { customerName: "Bagus", phone: "08123456789", email: "a@b.c" },
			});
			return new Response(
				JSON.stringify({
					data: { id: "tx-1", orderId: "PF-1", status: "pending", paymentNumber: "0002010102" },
				}),
				{ status: 201, headers: { "content-type": "application/json" } },
			) as Response;
		});

		const result = await createQrisTransaction(
			{
				orderId: "PF-1",
				amountIdr: 12000,
				customerName: "Bagus",
				phone: "08123456789",
				email: "a@b.c",
				expiryMinutes: 30,
			},
			{ fetchImpl: fetchImpl as unknown as typeof fetch },
		);

		expect(result.qrString).toBe("0002010102");
		expect(result.status).toBe("pending");
	});

	it("melempar galat saat Paywuz tidak mengembalikan status pending", async () => {
		const fetchImpl = vi.fn(
			async () =>
				new Response(JSON.stringify({ data: { id: "tx-1", orderId: "PF-1", status: "failed" } }), {
					status: 200,
					headers: { "content-type": "application/json" },
				}) as Response,
		);

		await expect(
			createQrisTransaction(
				{
					orderId: "PF-1",
					amountIdr: 12000,
					customerName: "Bagus",
					phone: "08123456789",
					email: "a@b.c",
					expiryMinutes: 30,
				},
				{ fetchImpl: fetchImpl as unknown as typeof fetch },
			),
		).rejects.toThrow("tidak menunggu bayar");
	});
});
