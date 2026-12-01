import { and, asc, eq, isNotNull, lte } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import { billingOrder } from "@reactive-resume/db/schema";
import { formatGrossAmount, getStatus, mapStatus, type MidtransTransactionStatus } from "./midtrans";
import { billingService } from "./service";

/**
 * Rekonsiliasi pengganti notifikasi yang hilang. Notifikasi Midtrans bisa gagal sampai (endpoint
 * mati, salah URL, atau diblokir), jadi pesanan yang masih menunggu dicek langsung ke sumbernya.
 * Modul ini tidak menyentuh database sendiri supaya kebijakannya bisa diuji tanpa Postgres.
 */

export type ReconcileCandidate = { id: string; providerOrderId: string; totalIdr: number };

export type ReconcileStatus = {
	status: MidtransTransactionStatus;
	grossAmount: string | null;
	transactionId: string | null;
};

export type ReconcileDeps = {
	findPending: (now: Date, limit: number) => Promise<ReconcileCandidate[]>;
	status: (providerOrderId: string) => Promise<ReconcileStatus>;
	settle: (input: { orderId: string; transactionId: string | null }) => Promise<unknown>;
	reject: (orderId: string) => Promise<unknown>;
	onProblem: (message: string, detail: Record<string, unknown>) => void;
};

export type ReconcileResult = {
	checked: number;
	settled: number;
	rejected: number;
	pending: number;
	skipped: number;
	failed: number;
};

/** Jeda supaya notifikasi yang masih di jalan diberi kesempatan lebih dulu; rekonsiliasi tidak balapan. */
const GRACE_MS = 2 * 60_000;
const BATCH = 20;

function defaultDeps(): ReconcileDeps {
	return {
		findPending: async (now, limit) => {
			const rows = await db
				.select({ id: billingOrder.id, providerOrderId: billingOrder.providerOrderId, totalIdr: billingOrder.totalIdr })
				.from(billingOrder)
				.where(
					and(
						eq(billingOrder.provider, "midtrans"),
						eq(billingOrder.status, "menunggu_bayar"),
						isNotNull(billingOrder.providerOrderId),
						lte(billingOrder.createdAt, new Date(now.getTime() - GRACE_MS)),
					),
				)
				.orderBy(asc(billingOrder.createdAt))
				.limit(limit);
			return rows.flatMap((row) =>
				row.providerOrderId ? [{ id: row.id, providerOrderId: row.providerOrderId, totalIdr: row.totalIdr }] : [],
			);
		},
		status: (providerOrderId) => getStatus(providerOrderId),
		settle: (input) => billingService.settleOrder(input),
		reject: (orderId) => billingService.markRejectedByOrderId(orderId),
		onProblem: (message, detail) => console.error(`[midtrans] ${message}`, detail),
	};
}

export async function reconcileGatewayOrders(now: Date = new Date(), deps?: ReconcileDeps): Promise<ReconcileResult> {
	const d = deps ?? defaultDeps();
	const result: ReconcileResult = { checked: 0, settled: 0, rejected: 0, pending: 0, skipped: 0, failed: 0 };

	const candidates = await d.findPending(now, BATCH);
	for (const order of candidates) {
		result.checked += 1;
		try {
			const remote = await d.status(order.providerOrderId);
			const mapped = mapStatus(remote.status);

			if (mapped === "lunas") {
				// Nominal yang sudah dibayar harus sama dengan yang tertulis di pesanan kita.
				const expected = formatGrossAmount(order.totalIdr);
				if (remote.grossAmount && remote.grossAmount !== expected) {
					result.skipped += 1;
					d.onProblem("rekonsiliasi melewati nominal yang tidak cocok", {
						orderId: order.id,
						grossAmount: remote.grossAmount,
						expected,
					});
					continue;
				}
				await d.settle({ orderId: order.id, transactionId: remote.transactionId });
				result.settled += 1;
				continue;
			}

			if (mapped === "ditolak") {
				await d.reject(order.id);
				result.rejected += 1;
				continue;
			}

			// pending dan expire dibiarkan: expire tetap ditangani penyapu lewat expires_at yang sama.
			result.pending += 1;
		} catch (error) {
			// Satu pesanan yang gagal tidak boleh menghentikan antrean; dicatat lalu lanjut.
			result.failed += 1;
			d.onProblem("rekonsiliasi gagal untuk satu pesanan", {
				orderId: order.id,
				message: error instanceof Error ? error.message : String(error),
			});
		}
	}

	return result;
}
