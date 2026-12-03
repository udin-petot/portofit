import type { OrderStatus } from "./service";

/** settle: add the credits. duplicate: already paid, nothing to do. ignore: must not add credits. */
export type GatewaySettleAction = "settle" | "duplicate" | "ignore";

/**
 * What a signed "paid" notification from a payment gateway may do to an order in each status.
 * Money that arrives late (`hangus`) or after an admin rejected the order (`ditolak`) is still honoured.
 * A refunded order already had its money and credits taken back: a resent or replayed notification
 * must not give the credits again.
 */
export function gatewaySettleAction(status: OrderStatus): GatewaySettleAction {
	switch (status) {
		case "menunggu_bayar":
		case "menunggu_verifikasi":
		case "hangus":
		case "ditolak":
			return "settle";
		case "lunas":
			return "duplicate";
		default:
			// `refund`, and any status added later, stays closed until someone decides otherwise.
			return "ignore";
	}
}
