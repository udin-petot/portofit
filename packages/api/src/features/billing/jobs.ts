import { asc } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import { billingJobRun } from "@reactive-resume/db/schema";
import { env } from "@reactive-resume/env/server";
import { reconcileGatewayOrders } from "./reconcile";
import { reconcilePaywuzOrders } from "./reconcile-paywuz";
import { sweepOrders } from "./sweep";

/**
 * Job billing: penyapu pesanan kedaluwarsa dan rekonsiliasi gateway. Keduanya idempoten, jadi aman
 * dijalankan dari scheduler dalam proses maupun dari cron luar — bahkan bila keduanya aktif.
 * Setiap putaran dicatat di `billing_job_run` supaya admin bisa melihat job terakhir benar-benar jalan.
 */

export const BILLING_JOBS = ["expiry", "reconcile"] as const;
export type BillingJob = (typeof BILLING_JOBS)[number];

export type BillingJobRun = {
	job: BillingJob;
	status: "sukses" | "gagal";
	detail: Record<string, unknown> | null;
	lastRunAt: Date;
};

/** Hasil satu job, apa pun bentuk detailnya. */
export type BillingJobResult = { job: BillingJob; status: "sukses" | "gagal"; detail: Record<string, unknown> };

function isBillingJob(value: string): value is BillingJob {
	return (BILLING_JOBS as readonly string[]).includes(value);
}

async function recordJobRun(job: BillingJob, status: "sukses" | "gagal", detail: Record<string, unknown>) {
	const now = new Date();
	await db
		.insert(billingJobRun)
		.values({ job, status, detail, lastRunAt: now })
		.onConflictDoUpdate({ target: billingJobRun.job, set: { status, detail, lastRunAt: now } });
}

export async function listJobRuns(): Promise<BillingJobRun[]> {
	const rows = await db.select().from(billingJobRun).orderBy(asc(billingJobRun.job));
	return rows.flatMap((row) =>
		isBillingJob(row.job)
			? [
					{
						job: row.job,
						status: row.status === "gagal" ? "gagal" : "sukses",
						detail: row.detail as Record<string, unknown> | null,
						lastRunAt: row.lastRunAt,
					},
				]
			: [],
	);
}

/** Rekonsiliasi semua jalur yang aktif; jalur yang dimatikan tidak dipanggil sama sekali. */
async function reconcileActiveProviders(): Promise<Record<string, unknown>> {
	const detail: Record<string, unknown> = {};
	if (env.MIDTRANS_ENABLED) detail.midtrans = await reconcileGatewayOrders();
	if (env.PAYWUZ_ENABLED) detail.paywuz = await reconcilePaywuzOrders();
	return detail;
}

export async function runBillingJob(job: BillingJob): Promise<BillingJobResult> {
	try {
		const detail = job === "expiry" ? await sweepOrders() : await reconcileActiveProviders();
		await recordJobRun(job, "sukses", detail);
		return { job, status: "sukses", detail };
	} catch (error) {
		const detail = { error: error instanceof Error ? error.message : String(error) };
		// Pencatatan gagal tidak boleh menutupi kegagalan aslinya.
		await recordJobRun(job, "gagal", detail).catch((recordError) => {
			console.error("[billing] gagal mencatat job run", recordError);
		});
		return { job, status: "gagal", detail };
	}
}

/** Scheduler dalam proses. Setiap putaran berjalan berurutan supaya tidak berebut transaksi. */
export function startBillingJobs(
	intervalMinutes: number,
	runner: (job: BillingJob) => Promise<BillingJobResult> = runBillingJob,
): { stop: () => void } {
	let running = false;

	const tick = async () => {
		if (running) return;
		running = true;
		try {
			for (const job of BILLING_JOBS) {
				const result = await runner(job);
				if (result.status === "gagal") console.error(`[billing] job ${job} gagal`, result.detail);
			}
		} finally {
			running = false;
		}
	};

	const timer = setInterval(tick, intervalMinutes * 60_000);
	// Putaran pertama diberi jeda supaya boot tidak bertabrakan dengan migrasi dan schema check.
	const first = setTimeout(tick, 20_000);
	return {
		stop: () => {
			clearInterval(timer);
			clearTimeout(first);
		},
	};
}
