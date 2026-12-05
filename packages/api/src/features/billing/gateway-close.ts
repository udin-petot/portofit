import { expireTransaction } from "./midtrans";
import { cancelTransaction } from "./paywuz";

type ClosableOrder = { id: string; provider: string; providerOrderId: string | null };

type CloseDeps = {
	paywuz: (providerOrderId: string) => Promise<void>;
	midtrans: (providerOrderId: string) => Promise<void>;
	log: (message: string, detail: Record<string, unknown>) => void;
};

const defaultDeps: CloseDeps = {
	paywuz: (providerOrderId) => cancelTransaction(providerOrderId),
	midtrans: (providerOrderId) => expireTransaction(providerOrderId),
	log: (message, detail) => console.error(message, detail),
};

/**
 * Tutup QR pesanan di gateway yang menerbitkannya, setelah pesanan kita tutup (dibatalkan pembeli,
 * lewat batas, atau ditolak admin). Hanya usaha terbaik: kalau gagal, pembayaran yang telanjur masuk
 * tetap ditangkap rekonsiliasi. Jalur manual tidak punya QR gateway. Tidak pernah melempar.
 */
export async function closeGatewayTransaction(
	order: ClosableOrder,
	reason: string,
	deps: CloseDeps = defaultDeps,
): Promise<boolean> {
	if (!order.providerOrderId) return false;
	const close = order.provider === "paywuz" ? deps.paywuz : order.provider === "midtrans" ? deps.midtrans : null;
	if (!close) return false;
	try {
		await close(order.providerOrderId);
		return true;
	} catch (error) {
		deps.log(`[billing] QR gateway gagal ditutup (${reason})`, {
			orderId: order.id,
			provider: order.provider,
			message: error instanceof Error ? error.message : String(error),
		});
		return false;
	}
}
