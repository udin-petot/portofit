import { describe, expect, it, vi } from "vitest";
import { closeGatewayTransaction } from "./gateway-close";

const deps = () => ({
	paywuz: vi.fn().mockResolvedValue(undefined),
	midtrans: vi.fn().mockResolvedValue(undefined),
	log: vi.fn(),
});

describe("closeGatewayTransaction", () => {
	it("menutup QR Paywuz lewat Paywuz, bukan Midtrans", async () => {
		const d = deps();
		const closed = await closeGatewayTransaction(
			{ id: "o1", provider: "paywuz", providerOrderId: "PF-1" },
			"lewat batas",
			d,
		);
		expect(closed).toBe(true);
		expect(d.paywuz).toHaveBeenCalledExactlyOnceWith("PF-1");
		expect(d.midtrans).not.toHaveBeenCalled();
	});

	it("menutup QR Midtrans lewat Midtrans", async () => {
		const d = deps();
		await closeGatewayTransaction({ id: "o1", provider: "midtrans", providerOrderId: "PF-2" }, "lewat batas", d);
		expect(d.midtrans).toHaveBeenCalledExactlyOnceWith("PF-2");
		expect(d.paywuz).not.toHaveBeenCalled();
	});

	it("tidak memanggil gateway untuk jalur manual atau pesanan tanpa nomor gateway", async () => {
		const d = deps();
		expect(await closeGatewayTransaction({ id: "o1", provider: "manual", providerOrderId: "PF-3" }, "x", d)).toBe(
			false,
		);
		expect(await closeGatewayTransaction({ id: "o2", provider: "paywuz", providerOrderId: null }, "x", d)).toBe(false);
		expect(d.paywuz).not.toHaveBeenCalled();
		expect(d.midtrans).not.toHaveBeenCalled();
	});

	it("mencatat kegagalan gateway tanpa melempar", async () => {
		const d = deps();
		d.paywuz.mockRejectedValue(new Error("timeout"));
		const closed = await closeGatewayTransaction(
			{ id: "o1", provider: "paywuz", providerOrderId: "PF-4" },
			"ditolak admin",
			d,
		);
		expect(closed).toBe(false);
		expect(d.log).toHaveBeenCalledExactlyOnceWith(
			"[billing] QR gateway gagal ditutup (ditolak admin)",
			expect.objectContaining({ orderId: "o1", provider: "paywuz", message: "timeout" }),
		);
	});
});
