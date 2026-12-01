import { timingSafeEqual } from "node:crypto";
import { reconcileGatewayOrders } from "@reactive-resume/api/features/billing/reconcile";
import { env } from "@reactive-resume/env/server";

/**
 * Rekonsiliasi pesanan gateway yang notifikasinya tidak sampai. Rute ini memakai secret yang sama
 * dengan cron lain dan tidak terlihat tanpa secret yang cocok.
 */
export async function handleMidtransReconcile(request: Request): Promise<Response> {
	const headers = { "Cache-Control": "no-store" };
	if (!env.CRON_SECRET) return new Response(null, { status: 404, headers });
	const supplied = Buffer.from(request.headers.get("authorization") ?? "");
	const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
	if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
		return new Response(null, { status: 401, headers });
	return Response.json(await reconcileGatewayOrders(), { headers });
}
