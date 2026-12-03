import { describe, expect, it } from "vitest";
import { gatewaySettleAction } from "./settle-policy";

describe("gatewaySettleAction", () => {
	it.each([
		["menunggu_bayar", "settle"],
		["menunggu_verifikasi", "settle"],
		["hangus", "settle"],
		["ditolak", "settle"],
		["lunas", "duplicate"],
		["refund", "ignore"],
	] as const)("treats a paid notification for a %s order as %s", (status, action) => {
		expect(gatewaySettleAction(status)).toBe(action);
	});

	it("keeps an unknown status closed", () => {
		expect(gatewaySettleAction("dibatalkan" as never)).toBe("ignore");
	});
});
