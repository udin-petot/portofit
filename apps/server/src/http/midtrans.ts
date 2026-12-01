import { formatGrossAmount, mapStatus, verifySignature } from "@reactive-resume/api/features/billing/midtrans";
import { billingService } from "@reactive-resume/api/features/billing/service";
import { env } from "@reactive-resume/env/server";

/**
 * Notifikasi HTTP dari Midtrans. Rute ini tanpa sesi, jadi keasliannya hanya dibuktikan `signature_key`.
 *
 * Selalu membalas 200 begitu tanda tangannya cocok, termasuk untuk pesanan yang tidak dikenal: notifikasi
 * yang sama bisa datang berkali-kali, dan membalas galat hanya membuat Midtrans mengulang kiriman yang
 * sudah diproses. Penolakan tetap tercatat di log, bukan di badan balasan.
 */

type Notification = {
	order_id?: unknown;
	status_code?: unknown;
	gross_amount?: unknown;
	signature_key?: unknown;
	transaction_status?: unknown;
	transaction_id?: unknown;
};

const headers = { "Cache-Control": "no-store" };

function text(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

export async function handleMidtransNotification(request: Request): Promise<Response> {
	// Tanpa kunci, rute ini tidak ada — sama seperti cron yang menjawab 404 saat secret belum diatur.
	if (!env.MIDTRANS_ENABLED || !env.MIDTRANS_SIGNATURE_SECRET_KEY) return new Response(null, { status: 404, headers });

	// Midtrans selalu mengirim JSON; badan lain hanya menambah permukaan yang tidak perlu dipercaya.
	const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
	if (!contentType.startsWith("application/json")) return new Response(null, { status: 400, headers });

	const payload = (await request.json().catch(() => null)) as Notification | null;
	const orderId = text(payload?.order_id);
	const statusCode = text(payload?.status_code);
	const grossAmount = text(payload?.gross_amount);
	const signatureKey = text(payload?.signature_key);
	const transactionStatus = text(payload?.transaction_status);
	if (!payload || !orderId || !statusCode || !grossAmount || !signatureKey || !transactionStatus) {
		return new Response(null, { status: 400, headers });
	}

	if (
		!verifySignature({
			orderId,
			statusCode,
			grossAmount,
			signatureSecret: env.MIDTRANS_SIGNATURE_SECRET_KEY,
			signatureKey,
		})
	) {
		// Notifikasi palsu tidak boleh memicu pengulangan, jadi dibalas 200 tanpa efek.
		console.error("[midtrans] notifikasi ditolak: signature tidak cocok", { orderId });
		return new Response(null, { status: 200, headers });
	}

	const order = await billingService.orderByProviderId(orderId);
	if (!order) {
		console.error("[midtrans] notifikasi untuk order_id yang tidak dikenal", { orderId });
		return new Response(null, { status: 200, headers });
	}

	// Nominal yang dibayar harus sama dengan yang tertulis di pesanan kita; selisih sekecil apa pun ditolak.
	const expectedAmount = formatGrossAmount(order.totalIdr);
	if (grossAmount !== expectedAmount) {
		console.error("[midtrans] nominal notifikasi tidak cocok", { orderId, grossAmount, expectedAmount });
		return new Response(null, { status: 200, headers });
	}

	const status = mapStatus(transactionStatus);
	if (status === "lunas") {
		await billingService.settleOrder({ orderId: order.id, transactionId: text(payload.transaction_id) });
	} else if (status === "ditolak") {
		await billingService.markRejectedByProvider(orderId);
	} else if (status === null) {
		// Refund, chargeback, dan status lain tidak menurunkan pesanan yang sudah lunas; uangnya
		// sudah masuk lebih dulu. Dicatat supaya tetap ada jejak untuk ditindak lanjuti manual.
		console.warn("[midtrans] status notifikasi tidak mengubah pesanan", { orderId, transactionStatus });
	}
	// `hangus` dibiarkan ke penyapu: ia memakai expires_at yang sama dan mengirim email hangus sekali saja.
	// `pending` tidak mengubah apa pun.

	return new Response("OK", { status: 200, headers });
}
