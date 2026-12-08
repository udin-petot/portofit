import { getTransactionStatus, mapStatus } from "./paywuz";
import { findReconcilableOrders } from "./reconcile-candidates";
import { billingService } from "./service";

/**
 * Rekonsiliasi Paywuz: pengganti notifikasi yang hilang. Webhook bisa gagal sampai (tunnel mati,
 * URL salah, atau Paywuz mengulang saat server 5xx), jadi pesanan yang masih menunggu, atau baru hangus, dicek
 * langsung ke API. Sama seperti rekonsiliasi Midtrans, modul ini menerima dependensi supaya
 * kebijakannya bisa diuji tanpa Postgres maupun jaringan.
 */

export type PaywuzCandidate = { id: string; providerOrderId: string; totalIdr: number };

export type PaywuzRemoteStatus = {
	status: string;
	totalPayment: number | null;
	transactionId: string | null;
};

export type PaywuzReconcileDeps = {
	findPending: (now: Date, limit: number) => Promise<PaywuzCandidate[]>;
	status: (providerOrderId: string) => Promise<PaywuzRemoteStatus>;
	settle: (input: { orderId: string; transactionId: string | null }) => Promise<unknown>;
	reject: (providerOrderId: string) => Promise<unknown>;
	onProblem: (message: string, detail: Record<string, unknown>) => void;
};

export type PaywuzReconcileResult = {
	checked: number;
	settled: number;
	rejected: number;
	pending: number;
	skipped: number;
	failed: number;
};

const BATCH = 20;

function defaultDeps(): PaywuzReconcileDeps {
	return {
		findPending: (now, limit) => findReconcilableOrders("paywuz", now, limit),
		status: async (providerOrderId) => {
			const remote = await getTransactionStatus(providerOrderId);
			return { status: remote.status, totalPayment: remote.totalPayment, transactionId: remote.id };
		},
		settle: (input) => billingService.settleOrder({ ...input, gateway: "paywuz" }),
		reject: (providerOrderId) => billingService.markRejectedByProvider(providerOrderId),
		onProblem: (message, detail) => console.error(`[paywuz] ${message}`, detail),
	};
}

export async function reconcilePaywuzOrders(
	now: Date = new Date(),
	deps?: PaywuzReconcileDeps,
): Promise<PaywuzReconcileResult> {
	const d = deps ?? defaultDeps();
	const result: PaywuzReconcileResult = { checked: 0, settled: 0, rejected: 0, pending: 0, skipped: 0, failed: 0 };

	const candidates = await d.findPending(now, BATCH);
	for (const order of candidates) {
		result.checked += 1;
		try {
			const remote = await d.status(order.providerOrderId);
			const mapped = mapStatus(remote.status);

			if (mapped === "lunas") {
				// Nominal harus sama dengan yang kita tagih. Kalau tidak, jangan kreditkan diam-diam;
				// biarkan admin melihat selisihnya.
				if (remote.totalPayment !== null && remote.totalPayment !== order.totalIdr) {
					result.skipped += 1;
					d.onProblem("nominal transaksi tidak cocok saat rekonsiliasi", {
						orderId: order.providerOrderId,
						expected: order.totalIdr,
						totalPayment: remote.totalPayment,
					});
					continue;
				}
				await d.settle({ orderId: order.id, transactionId: remote.transactionId });
				result.settled += 1;
				continue;
			}

			if (mapped === "ditolak") {
				await d.reject(order.providerOrderId);
				result.rejected += 1;
				continue;
			}

			if (mapped === "pending") {
				result.pending += 1;
				continue;
			}

			result.skipped += 1;
		} catch (error) {
			result.failed += 1;
			d.onProblem("rekonsiliasi gagal", {
				orderId: order.providerOrderId,
				error: error instanceof Error ? error.message : String(error),
			});
		}
	}

	return result;
}
