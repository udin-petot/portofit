import { resolveAuthenticationFromRequestHeaders } from "@reactive-resume/api/context";
import { billingService } from "@reactive-resume/api/features/billing/service";
import { getStorageService } from "@reactive-resume/api/features/storage";

/**
 * Gambar QR milik satu pesanan gateway. Disimpan di storage sendiri, bukan ditautkan ke URL
 * Midtrans, supaya ID transaksi tidak bocor lewat DevTools dan kunci server tidak pernah ikut
 * ke browser. Hanya pemilik pesanan yang bisa membaca; selain itu jawabannya sama dengan
 * pesanan yang tidak ada.
 */
export async function handleBillingQr(request: Request, orderId: string): Promise<Response> {
	const authentication = await resolveAuthenticationFromRequestHeaders(request.headers).catch(() => null);
	if (!authentication?.permissions.includes("read")) return notFound();

	const qrPath = await billingService.qrPathForUser(authentication.user.id, orderId);
	if (!qrPath) return notFound();

	const stored = await getStorageService().read(qrPath);
	if (!stored) return notFound();

	return new Response(toArrayBuffer(stored.data), {
		headers: {
			"Content-Type": "image/png",
			"Content-Length": String(stored.size),
			// QR ini hanya boleh hidup selama pesanannya bisa dibayar; jangan disimpan browser atau proxy.
			"Cache-Control": "private, no-store",
			"X-Content-Type-Options": "nosniff",
			"Cross-Origin-Resource-Policy": "same-site",
			"Referrer-Policy": "strict-origin-when-cross-origin",
		},
	});
}

function notFound() {
	return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

function toArrayBuffer(data: Uint8Array): ArrayBuffer {
	return data.byteOffset === 0 && data.byteLength === data.buffer.byteLength
		? (data.buffer as ArrayBuffer)
		: (data.slice().buffer as ArrayBuffer);
}
