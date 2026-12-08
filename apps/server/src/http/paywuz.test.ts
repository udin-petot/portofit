import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeWebhookSignature } from "@reactive-resume/api/features/billing/paywuz";

const KEY = "pk_sand_test";

const mocks = vi.hoisted(() => ({
	env: { PAYWUZ_ENABLED: true as boolean, PAYWUZ_API_KEY: "pk_sand_test" as string | undefined },
	orderByProviderId: vi.fn(),
	settleOrder: vi.fn(),
	markRejectedByProvider: vi.fn(),
	recordGatewayAnomaly: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@reactive-resume/env/server", () => ({ env: mocks.env }));
vi.mock("@reactive-resume/api/features/billing/admin-alert", () => ({
	recordGatewayAnomaly: mocks.recordGatewayAnomaly,
}));
vi.mock("@reactive-resume/api/features/billing/service", () => ({
	billingService: {
		orderByProviderId: mocks.orderByProviderId,
		settleOrder: mocks.settleOrder,
		markRejectedByProvider: mocks.markRejectedByProvider,
	},
}));

const { handlePaywuzNotification } = await import("./paywuz");

type Body = { id: string; orderId: string; amount: number; totalPayment: number; status: string };

function body(overrides: Partial<Body> = {}): Body {
	return { id: "tx-1", orderId: "PF-order-1", amount: 9640, totalPayment: 12000, status: "settlement", ...overrides };
}

function post(payload: unknown, signed = true): Request {
	const raw = JSON.stringify(payload);
	return new Request("http://localhost/api/billing/paywuz/notification", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"x-paywuz-event": "transaction.settlement",
			...(signed ? { "x-paywuz-signature": computeWebhookSignature(raw, KEY) } : {}),
		},
		body: raw,
	});
}

beforeEach(() => {
	mocks.env.PAYWUZ_ENABLED = true;
	mocks.env.PAYWUZ_API_KEY = KEY;
	mocks.orderByProviderId.mockReset().mockResolvedValue({ id: "order-1", totalIdr: 12000, status: "menunggu_bayar" });
	mocks.settleOrder.mockReset().mockResolvedValue({ settled: true });
	mocks.markRejectedByProvider.mockReset().mockResolvedValue(null);
});

describe("rute aktif hanya saat gateway menyala", () => {
	it("menjawab 404 saat PAYWUZ_ENABLED mati", async () => {
		mocks.env.PAYWUZ_ENABLED = false;
		const response = await handlePaywuzNotification(post(body()));
		expect(response.status).toBe(404);
	});

	it("menjawab 404 saat kunci belum diatur", async () => {
		mocks.env.PAYWUZ_API_KEY = undefined;
		const response = await handlePaywuzNotification(post(body()));
		expect(response.status).toBe(404);
	});
});

describe("badan permintaan", () => {
	it("menjawab 400 saat content-type bukan JSON", async () => {
		const request = new Request("http://localhost/api/billing/paywuz/notification", {
			method: "POST",
			headers: { "content-type": "text/plain" },
			body: "halo",
		});
		const response = await handlePaywuzNotification(request);
		expect(response.status).toBe(400);
		expect(mocks.orderByProviderId).not.toHaveBeenCalled();
	});

	it("membalas 200 tanpa efek saat tanda tangan tidak ada", async () => {
		const response = await handlePaywuzNotification(post(body(), false));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});

	it("membalas 200 tanpa efek saat tanda tangan salah", async () => {
		const raw = JSON.stringify(body());
		const request = new Request("http://localhost/api/billing/paywuz/notification", {
			method: "POST",
			headers: { "content-type": "application/json", "x-paywuz-signature": "sha256=deadbeef" },
			body: raw,
		});
		const response = await handlePaywuzNotification(request);
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});
});

describe("pemrosesan notifikasi", () => {
	it("melunasi pesanan pada settlement", async () => {
		const response = await handlePaywuzNotification(post(body()));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).toHaveBeenCalledWith({ orderId: "order-1", transactionId: "tx-1", gateway: "paywuz" });
	});

	it("menolak pesanan pada cancelled", async () => {
		const response = await handlePaywuzNotification(post(body({ status: "cancelled" })));
		expect(response.status).toBe(200);
		expect(mocks.markRejectedByProvider).toHaveBeenCalledWith("PF-order-1");
	});

	it("mengabaikan nominal yang tidak cocok", async () => {
		const response = await handlePaywuzNotification(post(body({ amount: 1000, totalPayment: 1000 })));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});

	it("menerima nominal pembeli dari totalPayment saat merchant menanggung biaya", async () => {
		const response = await handlePaywuzNotification(post(body({ amount: 9640, totalPayment: 12000 })));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).toHaveBeenCalledWith({ orderId: "order-1", transactionId: "tx-1", gateway: "paywuz" });
	});

	it("records an unknown order for admins instead of only logging it", async () => {
		mocks.orderByProviderId.mockResolvedValue(null);
		await handlePaywuzNotification(post(body()));
		expect(mocks.recordGatewayAnomaly).toHaveBeenCalledWith(
			expect.objectContaining({ gateway: "paywuz", action: "gateway.unknown_order", providerOrderId: "PF-order-1" }),
		);
	});

	it("records an amount mismatch for admins, with both numbers", async () => {
		await handlePaywuzNotification(post(body({ totalPayment: 11000 })));
		expect(mocks.recordGatewayAnomaly).toHaveBeenCalledWith(
			expect.objectContaining({
				gateway: "paywuz",
				action: "gateway.amount_mismatch",
				orderId: "order-1",
				providerOrderId: "PF-order-1",
				detail: expect.objectContaining({ expectedIdr: 12000, reportedIdr: 11000 }),
			}),
		);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});

	it("leaves the audit alone when the notification is healthy", async () => {
		await handlePaywuzNotification(post(body()));
		expect(mocks.recordGatewayAnomaly).not.toHaveBeenCalled();
	});

	it("mengabaikan pesanan yang tidak dikenal tanpa mengulang kiriman", async () => {
		mocks.orderByProviderId.mockResolvedValue(null);
		const response = await handlePaywuzNotification(post(body()));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});

	it("tidak menurunkan pesanan pada status tak dikenal", async () => {
		const response = await handlePaywuzNotification(post(body({ status: "refund" })));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
		expect(mocks.markRejectedByProvider).not.toHaveBeenCalled();
	});
});
