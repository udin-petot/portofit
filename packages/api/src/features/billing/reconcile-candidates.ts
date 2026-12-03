import { and, asc, eq, gte, isNotNull, lte, or, sql } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import { billingOrder } from "@reactive-resume/db/schema";

export type ReconcileCandidateRow = { id: string; providerOrderId: string; totalIdr: number };

/** Jeda supaya notifikasi yang masih di jalan diberi kesempatan lebih dulu; rekonsiliasi tidak balapan. */
export const RECONCILE_GRACE_MS = 2 * 60_000;

/**
 * Pesanan yang sudah hangus tetap dicek selama ini. Pembeli bisa membayar di menit terakhir lalu webhook-nya
 * hilang; penyapu menghanguskannya lebih dulu, dan tanpa ini uangnya masuk tapi kreditnya tidak.
 * Sehari cukup untuk menutup server atau job yang mati lama.
 */
export const LATE_SETTLEMENT_WINDOW_MS = 24 * 60 * 60_000;

/**
 * Pesanan gateway yang perlu dicocokkan ke penyedia: yang masih menunggu bayar, lalu yang hangus belum lama.
 * Yang menunggu bayar didahulukan supaya pesanan hangus tidak menghabiskan jatah satu putaran.
 */
export async function findReconcilableOrders(
	provider: "midtrans" | "paywuz",
	now: Date,
	limit: number,
): Promise<ReconcileCandidateRow[]> {
	const rows = await db
		.select({ id: billingOrder.id, providerOrderId: billingOrder.providerOrderId, totalIdr: billingOrder.totalIdr })
		.from(billingOrder)
		.where(
			and(
				eq(billingOrder.provider, provider),
				isNotNull(billingOrder.providerOrderId),
				lte(billingOrder.createdAt, new Date(now.getTime() - RECONCILE_GRACE_MS)),
				or(
					eq(billingOrder.status, "menunggu_bayar"),
					and(
						eq(billingOrder.status, "hangus"),
						gte(billingOrder.expiresAt, new Date(now.getTime() - LATE_SETTLEMENT_WINDOW_MS)),
					),
				),
			),
		)
		.orderBy(asc(sql`${billingOrder.status} <> 'menunggu_bayar'`), asc(billingOrder.createdAt))
		.limit(limit);
	return rows.flatMap((row) =>
		row.providerOrderId ? [{ id: row.id, providerOrderId: row.providerOrderId, totalIdr: row.totalIdr }] : [],
	);
}
