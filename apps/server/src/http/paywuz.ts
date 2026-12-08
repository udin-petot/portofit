import { recordGatewayAnomaly } from "@reactive-resume/api/features/billing/admin-alert";
import { mapStatus, verifyWebhookSignature } from "@reactive-resume/api/features/billing/paywuz";
import { billingService } from "@reactive-resume/api/features/billing/service";
import { env } from "@reactive-resume/env/server";

/**
 * Webhook Paywuz. Rute ini tanpa sesi, jadi keasliannya hanya dibuktikan header `X-Paywuz-Signature`
 * (HMAC-SHA256 badan mentah dengan API key proyek).
 *
 * Selalu membalas 200 setelah tanda tangan cocok, termasuk untuk pesanan yang tidak dikenal: Paywuz
 * mengulang kiriman pada 5xx, dan kiriman yang sudah diproses tidak boleh diproses dua kali.
 */

type Notification = {
	orderId?: unknown;
	amount?: unknown;
	totalPayment?: unknown;
	status?: unknown;
	id?: unknown;
};

const headers = { "Cache-Control": "no-store" };

function text(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

export async function handlePaywuzNotification(request: Request): Promise<Response> {
	if (!env.PAYWUZ_ENABLED || !env.PAYWUZ_API_KEY) return new Response(null, { status: 404, headers });

	const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
	if (!contentType.startsWith("application/json")) return new Response(null, { status: 400, headers });

	// Badan dibaca sebagai teks karena tanda tangan dihitung dari byte aslinya, bukan dari JSON yang sudah diurai.
	const raw = await request.text();
	const signature = request.headers.get("x-paywuz-signature") ?? "";
	if (!signature || !verifyWebhookSignature(raw, signature, env.PAYWUZ_API_KEY)) {
		console.error("[paywuz] notifikasi ditolak: signature tidak cocok");
		return new Response(null, { status: 200, headers });
	}

	const payload = (() => {
		try {
			return JSON.parse(raw) as Notification;
		} catch {
			return null;
		}
	})();
	const orderId = text(payload?.orderId);
	const status = text(payload?.status);
	if (!payload || !orderId || !status || typeof payload.amount !== "number") {
		return new Response(null, { status: 400, headers });
	}

	const event = request.headers.get("x-paywuz-event") ?? status;
	const order = await billingService.orderByProviderId(orderId);
	if (!order) {
		// An order id we never issued is either a misconfigured merchant or someone probing; either way an
		// admin has to be able to see it, not just whoever reads the log at the time.
		console.error("[paywuz] notifikasi untuk order_id yang tidak dikenal", { orderId, event });
		await recordGatewayAnomaly({
			gateway: "paywuz",
			action: "gateway.unknown_order",
			providerOrderId: orderId,
			detail: { status, event, transactionId: text(payload.id) },
		}).catch(() => {});
		return new Response(null, { status: 200, headers });
	}

	// Nominal yang dibayar pembeli harus sama dengan total pesanan kita. `totalPayment` memuat nominal
	// pembeli (feeByMerchant: benar = persis total pesanan), sedangkan `amount` berisi penerimaan bersih.
	const paid =
		typeof payload.totalPayment === "number"
			? payload.totalPayment
			: typeof payload.amount === "number"
				? payload.amount
				: null;
	if (paid !== order.totalIdr) {
		console.error("[paywuz] nominal notifikasi tidak cocok", {
			orderId,
			amount: payload.amount,
			totalPayment: payload.totalPayment,
			expected: order.totalIdr,
		});
		await recordGatewayAnomaly({
			gateway: "paywuz",
			action: "gateway.amount_mismatch",
			orderId: order.id,
			providerOrderId: orderId,
			detail: {
				expectedIdr: order.totalIdr,
				reportedIdr: paid,
				amount: payload.amount,
				totalPayment: payload.totalPayment,
				transactionId: text(payload.id),
			},
		}).catch(() => {});
		return new Response(null, { status: 200, headers });
	}

	const mapped = mapStatus(status);
	if (mapped === "lunas") {
		await billingService.settleOrder({ orderId: order.id, transactionId: text(payload.id), gateway: "paywuz" });
	} else if (mapped === "ditolak") {
		await billingService.markRejectedByProvider(orderId);
	} else if (mapped === null) {
		console.warn("[paywuz] status notifikasi tidak mengubah pesanan", { orderId, status, event });
	}
	// `pending` tidak mengubah apa pun; `hangus` diserahkan ke penyapu yang memakai expires_at yang sama.

	return new Response("OK", { status: 200, headers });
}
