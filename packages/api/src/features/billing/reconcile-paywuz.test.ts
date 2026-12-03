import { describe, expect, it, vi } from "vitest";
import { reconcilePaywuzOrders, type PaywuzCandidate, type PaywuzReconcileDeps } from "./reconcile-paywuz";

const now = new Date("2026-12-01T10:00:00Z");

function candidate(overrides: Partial<PaywuzCandidate> = {}): PaywuzCandidate {
	return { id: "order-1", providerOrderId: "PF-1", totalIdr: 27000, ...overrides };
}

function deps(overrides: Partial<PaywuzReconcileDeps> = {}): PaywuzReconcileDeps {
	return {
		findPending: async () => [candidate()],
		status: async () => ({ status: "settlement", totalPayment: 27000, transactionId: "tx-1" }),
		settle: vi.fn(async () => ({ settled: true })),
		reject: vi.fn(async () => null),
		onProblem: vi.fn(),
		...overrides,
	};
}

describe("reconcilePaywuzOrders", () => {
	it("melunasi pesanan hangus yang ternyata dibayar di menit terakhir", async () => {
		const d = deps({ findPending: async () => [candidate({ id: "late-order", providerOrderId: "PF-late" })] });

		const result = await reconcilePaywuzOrders(now, d);

		expect(d.settle).toHaveBeenCalledWith({ orderId: "late-order", transactionId: "tx-1" });
		expect(result.settled).toBe(1);
	});

	it("melunasi pesanan yang sudah settlement di Paywuz", async () => {
		const d = deps();

		const result = await reconcilePaywuzOrders(now, d);

		expect(result).toMatchObject({ checked: 1, settled: 1, rejected: 0, pending: 0, skipped: 0, failed: 0 });
		expect(d.settle).toHaveBeenCalledExactlyOnceWith({ orderId: "order-1", transactionId: "tx-1" });
		expect(d.reject).not.toHaveBeenCalled();
	});

	it("menolak pesanan yang dibatalkan atau gagal", async () => {
		const d = deps({
			status: async () => ({ status: "cancelled", totalPayment: 27000, transactionId: "tx-1" }),
		});

		const result = await reconcilePaywuzOrders(now, d);

		expect(result.rejected).toBe(1);
		expect(d.reject).toHaveBeenCalledExactlyOnceWith("PF-1");
		expect(d.settle).not.toHaveBeenCalled();
	});

	it("melewati nominal yang tidak cocok dan tidak memberi kredit", async () => {
		const d = deps({
			status: async () => ({ status: "settlement", totalPayment: 10000, transactionId: "tx-1" }),
		});

		const result = await reconcilePaywuzOrders(now, d);

		expect(result.skipped).toBe(1);
		expect(result.settled).toBe(0);
		expect(d.settle).not.toHaveBeenCalled();
		expect(d.onProblem).toHaveBeenCalledOnce();
	});

	it("tidak menyentuh pesanan yang masih pending", async () => {
		const d = deps({
			status: async () => ({ status: "pending", totalPayment: 27000, transactionId: null }),
		});

		const result = await reconcilePaywuzOrders(now, d);

		expect(result.pending).toBe(1);
		expect(d.settle).not.toHaveBeenCalled();
		expect(d.reject).not.toHaveBeenCalled();
	});

	it("satu pesanan yang gagal tidak menghentikan pesanan berikutnya", async () => {
		const status = vi
			.fn<PaywuzReconcileDeps["status"]>()
			.mockRejectedValueOnce(new Error("jaringan putus"))
			.mockResolvedValueOnce({ status: "settlement", totalPayment: 27000, transactionId: "tx-2" });
		const d = deps({
			findPending: async () => [candidate(), candidate({ id: "order-2", providerOrderId: "PF-2" })],
			status,
		});

		const result = await reconcilePaywuzOrders(now, d);

		expect(result).toMatchObject({ checked: 2, settled: 1, failed: 1 });
		expect(d.settle).toHaveBeenCalledExactlyOnceWith({ orderId: "order-2", transactionId: "tx-2" });
		expect(d.onProblem).toHaveBeenCalledOnce();
	});
});
