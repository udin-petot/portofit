import { t } from "@lingui/core/macro";
import { ORPCError } from "@orpc/client";
import { toast } from "@reactive-resume/ui/components/toast";
import { SUPPORT_WHATSAPP_URL } from "@reactive-resume/utils/support-faq";

/** The server sends this code when the payment gateway can't issue a QR (`GATEWAY_UNAVAILABLE` in billing/service.ts). */
export const isGatewayUnavailable = (error: unknown) =>
	error instanceof ORPCError && (error.data as { code?: string } | undefined)?.code === "GATEWAY_UNAVAILABLE";

const openInNewTab = (url: string) => {
	window.open(url, "_blank", "noopener,noreferrer");
};

/**
 * Tells the buyer why an order didn't start. A gateway outage gets its own message: nothing was charged,
 * try again, or reach the admin on WhatsApp. It stays until closed so the WhatsApp action can be tapped.
 */
export function notifyOrderFailed(error: unknown, openLink: (url: string) => void = openInNewTab) {
	if (isGatewayUnavailable(error)) {
		toast.add({
			type: "error",
			timeout: 0,
			description: t`QRIS payment is down for a moment. You weren't charged. Try again in a few minutes.`,
			actionProps: { children: t`Chat admin`, onClick: () => openLink(SUPPORT_WHATSAPP_URL) },
		});
		return;
	}
	toast.add({ type: "error", description: t`Could not start the order. Try again.` });
}
