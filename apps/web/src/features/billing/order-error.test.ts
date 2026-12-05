import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { ORPCError } from "@orpc/client";
import { toast } from "@reactive-resume/ui/components/toast";
import { SUPPORT_WHATSAPP_URL } from "@reactive-resume/utils/support-faq";
import { isGatewayUnavailable, notifyOrderFailed } from "./order-error";

vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: vi.fn() } }));

const add = vi.mocked(toast.add);

const gatewayDown = () =>
	new ORPCError("SERVICE_UNAVAILABLE", {
		message: "Pembayaran QRIS sedang gangguan.",
		data: { code: "GATEWAY_UNAVAILABLE" },
	});

describe("notifyOrderFailed", () => {
	beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
	beforeEach(() => add.mockReset());

	it("tells the buyer to retry and offers the admin's WhatsApp when the gateway is down", () => {
		const openLink = vi.fn();
		notifyOrderFailed(gatewayDown(), openLink);

		expect(add).toHaveBeenCalledOnce();
		const options = add.mock.calls[0]?.[0];
		expect(options).toMatchObject({
			type: "error",
			timeout: 0,
			description: "QRIS payment is down for a moment. You weren't charged. Try again in a few minutes.",
		});
		expect(options?.actionProps?.children).toBe("Chat admin");

		options?.actionProps?.onClick?.({} as never);
		expect(openLink).toHaveBeenCalledExactlyOnceWith(SUPPORT_WHATSAPP_URL);
	});

	it("keeps the plain retry message for any other failure", () => {
		notifyOrderFailed(new ORPCError("NOT_FOUND", { message: "Paket tidak ditemukan." }));
		notifyOrderFailed(new TypeError("Failed to fetch"));

		expect(add).toHaveBeenCalledTimes(2);
		for (const [options] of add.mock.calls) {
			expect(options).toEqual({ type: "error", description: "Could not start the order. Try again." });
		}
	});
});

describe("isGatewayUnavailable", () => {
	it("only matches the gateway code", () => {
		expect(isGatewayUnavailable(gatewayDown())).toBe(true);
		expect(isGatewayUnavailable(new ORPCError("SERVICE_UNAVAILABLE", { data: { code: "AI_PAUSED" } }))).toBe(false);
		expect(isGatewayUnavailable(new Error("GATEWAY_UNAVAILABLE"))).toBe(false);
	});
});
