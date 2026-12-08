import { timingSafeEqual } from "node:crypto";
import { reconcilePaywuzOrders } from "@reactive-resume/api/features/billing/reconcile-paywuz";
import { env } from "@reactive-resume/env/server";

/**
 * Rekonsiliasi pesanan Paywuz yang notifikasinya tidak sampai. Sama seperti rute Midtrans: secret cron
 * yang sama, dan rute tidak terlihat tanpa secret yang cocok.
 */
export async function handlePaywuzReconcile(request: Request): Promise<Response> {
	const headers = { "Cache-Control": "no-store" };
	if (!env.CRON_SECRET) return new Response(null, { status: 404, headers });
	const supplied = Buffer.from(request.headers.get("authorization") ?? "");
	const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
	if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
		return new Response(null, { status: 401, headers });
	return Response.json(await reconcilePaywuzOrders(), { headers });
}
