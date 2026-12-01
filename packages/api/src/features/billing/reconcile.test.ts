import { describe, expect, it, vi } from "vitest";
import { reconcileGatewayOrders, type ReconcileCandidate, type ReconcileDeps } from "./reconcile";

const now = new Date("2026-12-01T10:00:00Z");

function candidate(overrides: Partial<ReconcileCandidate> = {}): ReconcileCandidate {
	return { id: "order-1", providerOrderId: "PF-1", totalIdr: 5000, ...overrides };
}

function deps(overrides: Partial<ReconcileDeps> = {}): ReconcileDeps {
	return {
		findPending: async () => [candidate()],
		status: async () => ({ status: "settlement", grossAmount: "5000.00", transactionId: "tx-1" }),
		settle: vi.fn(async () => ({ settled: true })),
		reject: vi.fn(async () => null),
		onProblem: vi.fn(),
		...overrides,
	};
}

describe("reconcileGatewayOrders", () => {
	it("melunasi pesanan yang sudah settlement di Midtrans", async () => {
		const d = deps();

		const result = await reconcileGatewayOrders(now, d);

		expect(result).toMatchObject({ checked: 1, settled: 1, rejected: 0, pending: 0, skipped: 0, failed: 0 });
		expect(d.settle).toHaveBeenCalledExactlyOnceWith({ orderId: "order-1", transactionId: "tx-1" });
		expect(d.reject).not.toHaveBeenCalled();
	});

	it("menolak pesanan yang ditolak bank", async () => {
		const d = deps({
			status: async () => ({ status: "deny", grossAmount: "5000.00", transactionId: "tx-1" }),
		});

		const result = await reconcileGatewayOrders(now, d);

		expect(result.rejected).toBe(1);
		expect(d.reject).toHaveBeenCalledExactlyOnceWith("order-1");
		expect(d.settle).not.toHaveBeenCalled();
	});

	it("melewati nominal yang tidak cocok dan tidak memberi kredit", async () => {
		const d = deps({
			status: async () => ({ status: "settlement", grossAmount: "1000.00", transactionId: "tx-1" }),
		});

		const result = await reconcileGatewayOrders(now, d);

		expect(result.skipped).toBe(1);
		expect(result.settled).toBe(0);
		expect(d.settle).not.toHaveBeenCalled();
		expect(d.onProblem).toHaveBeenCalledOnce();
	});

	it("tidak menyentuh pesanan yang masih pending atau sudah expire", async () => {
		const d = deps({
			status: async () => ({ status: "expire", grossAmount: "5000.00", transactionId: null }),
		});

		const result = await reconcileGatewayOrders(now, d);

		expect(result.pending).toBe(1);
		expect(d.settle).not.toHaveBeenCalled();
		expect(d.reject).not.toHaveBeenCalled();
	});

	it("satu pesanan yang gagal tidak menghentikan pesanan berikutnya", async () => {
		const status = vi
			.fn()
			.mockRejectedValueOnce(new Error("Midtrans tidak bisa dihubungi."))
			.mockResolvedValueOnce({ status: "settlement", grossAmount: "5000.00", transactionId: "tx-2" });
		const d = deps({
			findPending: async () => [candidate(), candidate({ id: "order-2", providerOrderId: "PF-2" })],
			status,
		});

		const result = await reconcileGatewayOrders(now, d);

		expect(result.failed).toBe(1);
		expect(result.settled).toBe(1);
		expect(d.settle).toHaveBeenCalledExactlyOnceWith({ orderId: "order-2", transactionId: "tx-2" });
	});
});
