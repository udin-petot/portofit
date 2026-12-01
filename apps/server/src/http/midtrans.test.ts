import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeSignature } from "@reactive-resume/api/features/billing/midtrans";

const SECRET = "synthetic-midtrans-signature-secret";

const mocks = vi.hoisted(() => ({
	env: {
		MIDTRANS_ENABLED: true as boolean,
		MIDTRANS_SIGNATURE_SECRET_KEY: "synthetic-midtrans-signature-secret" as string | undefined,
	},
	orderByProviderId: vi.fn(),
	settleOrder: vi.fn(),
	markRejectedByProvider: vi.fn(),
}));

vi.mock("@reactive-resume/env/server", () => ({ env: mocks.env }));
vi.mock("@reactive-resume/api/features/billing/service", () => ({
	billingService: {
		orderByProviderId: mocks.orderByProviderId,
		settleOrder: mocks.settleOrder,
		markRejectedByProvider: mocks.markRejectedByProvider,
	},
}));

const { handleMidtransNotification } = await import("./midtrans");

type Body = {
	order_id: string;
	status_code: string;
	gross_amount: string;
	transaction_status: string;
	transaction_id: string;
	signature_key: string;
};

function notification(overrides: Partial<Omit<Body, "signature_key">> = {}): Body {
	const base = {
		order_id: "PF-order-1",
		status_code: "200",
		gross_amount: "5000.00",
		transaction_status: "settlement",
		transaction_id: "tx-1",
		...overrides,
	};
	return {
		...base,
		signature_key: computeSignature({
			orderId: base.order_id,
			statusCode: base.status_code,
			grossAmount: base.gross_amount,
			signatureSecret: SECRET,
		}),
	};
}

function post(body: unknown): Request {
	return new Request("http://localhost/api/billing/midtrans/notification", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

beforeEach(() => {
	mocks.env.MIDTRANS_ENABLED = true;
	mocks.env.MIDTRANS_SIGNATURE_SECRET_KEY = SECRET;
	mocks.orderByProviderId.mockReset().mockResolvedValue({ id: "order-1", totalIdr: 5000, status: "menunggu_bayar" });
	mocks.settleOrder.mockReset().mockResolvedValue({ settled: true });
	mocks.markRejectedByProvider.mockReset().mockResolvedValue(null);
});

describe("rute aktif hanya saat gateway menyala", () => {
	it("menjawab 404 saat MIDTRANS_ENABLED mati", async () => {
		mocks.env.MIDTRANS_ENABLED = false;
		const response = await handleMidtransNotification(post(notification()));
		expect(response.status).toBe(404);
		expect(mocks.orderByProviderId).not.toHaveBeenCalled();
	});

	it("menjawab 404 saat kunci signature belum diatur", async () => {
		mocks.env.MIDTRANS_SIGNATURE_SECRET_KEY = undefined;
		const response = await handleMidtransNotification(post(notification()));
		expect(response.status).toBe(404);
	});
});

describe("permintaan cacat", () => {
	it("menjawab 400 saat badan bukan JSON", async () => {
		const request = new Request("http://localhost/api/billing/midtrans/notification", {
			method: "POST",
			body: "bukan json",
		});
		expect((await handleMidtransNotification(request)).status).toBe(400);
	});

	it("menjawab 400 saat content-type bukan JSON", async () => {
		const request = new Request("http://localhost/api/billing/midtrans/notification", {
			method: "POST",
			headers: { "content-type": "text/plain" },
			body: JSON.stringify(notification()),
		});
		expect((await handleMidtransNotification(request)).status).toBe(400);
		expect(mocks.orderByProviderId).not.toHaveBeenCalled();
	});

	it("menjawab 400 saat satu field wajib hilang", async () => {
		const body = notification();
		delete (body as Partial<Body>).transaction_status;
		expect((await handleMidtransNotification(post(body))).status).toBe(400);
	});
});

describe("notifikasi yang tidak boleh dipercaya", () => {
	it("membalas 200 tapi tidak menyentuh pesanan saat signature salah", async () => {
		const body = { ...notification(), signature_key: "a".repeat(128) };
		const response = await handleMidtransNotification(post(body));
		expect(response.status).toBe(200);
		expect(mocks.orderByProviderId).not.toHaveBeenCalled();
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});

	it("menolak nominal yang tidak sama dengan pesanan", async () => {
		const body = notification({ gross_amount: "1000.00" });
		const response = await handleMidtransNotification(post(body));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});

	it("mengabaikan order_id yang tidak dikenal", async () => {
		mocks.orderByProviderId.mockResolvedValue(null);
		const response = await handleMidtransNotification(post(notification()));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});
});

describe("transisi status", () => {
	it("memberi kredit sekali saat settlement", async () => {
		const response = await handleMidtransNotification(post(notification()));
		expect(response.status).toBe(200);
		expect(mocks.settleOrder).toHaveBeenCalledExactlyOnceWith({ orderId: "order-1", transactionId: "tx-1" });
	});

	it("menandai ditolak saat pembayaran ditolak bank", async () => {
		await handleMidtransNotification(post(notification({ transaction_status: "deny", status_code: "202" })));
		expect(mocks.markRejectedByProvider).toHaveBeenCalledExactlyOnceWith("PF-order-1");
		expect(mocks.settleOrder).not.toHaveBeenCalled();
	});

	it("membiarkan hangus ke penyapu, bukan ke webhook", async () => {
		await handleMidtransNotification(post(notification({ transaction_status: "expire", status_code: "407" })));
		expect(mocks.settleOrder).not.toHaveBeenCalled();
		expect(mocks.markRejectedByProvider).not.toHaveBeenCalled();
	});

	it("tidak mengubah apa pun saat masih pending", async () => {
		await handleMidtransNotification(post(notification({ transaction_status: "pending", status_code: "201" })));
		expect(mocks.settleOrder).not.toHaveBeenCalled();
		expect(mocks.markRejectedByProvider).not.toHaveBeenCalled();
	});

	it("tidak menurunkan pesanan saat refund atau chargeback", async () => {
		await handleMidtransNotification(post(notification({ transaction_status: "refund", status_code: "200" })));
		await handleMidtransNotification(post(notification({ transaction_status: "chargeback", status_code: "200" })));
		expect(mocks.settleOrder).not.toHaveBeenCalled();
		expect(mocks.markRejectedByProvider).not.toHaveBeenCalled();
	});
});
