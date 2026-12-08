import { pathToFileURL } from "node:url";
import { serve } from "@hono/node-server";
import { env } from "@reactive-resume/env/server";
import { runStartupChecks } from "./startup/checks";

export async function main() {
	await runStartupChecks();

	// Load and initialize auth only after migrations have created the provider tables.
	const { createApp } = await import("./http/app");
	const { initializeAuth } = await import("@reactive-resume/auth/config");
	await initializeAuth();
	const { promoteConfiguredAdmins } = await import("./startup/admin-bootstrap");
	try {
		const promoted = await promoteConfiguredAdmins();
		if (promoted > 0) console.info(`[admin] Promoted ${promoted} configured account(s) to admin.`);
	} catch (error) {
		// A convenience bootstrap must not take the site down. Fix ADMIN_EMAILS or the database, then restart.
		console.error("[admin] Could not promote configured admins.", error);
	}
	const { startCareerScheduler } = await import("./startup/career-scheduler");
	const { startTrashScheduler } = await import("./startup/trash-scheduler");

	// Safety net: Node 24 crashes the whole process on an unhandled rejection. One request's
	// stray promise must not take the server down for everyone, so log and keep serving.
	// Registered after startup checks so a broken startup still fails loudly. (Left uncaught
	// exceptions on Node's default crash-and-restart, since process state is unsafe after one.)
	process.on("unhandledRejection", (reason) => {
		console.error("[unhandledRejection]", reason);
	});

	const port =
		process.env.NODE_ENV === "production" ? Number.parseInt(process.env.PORT ?? "3000", 10) : env.SERVER_PORT;

	const app = createApp();

	const server = serve(
		{
			fetch: app.fetch,
			port,
		},
		(info) => {
			console.info(`🚀 Up and running on http://localhost:${info.port}`);
		},
	);
	const careerScheduler = startCareerScheduler();
	const trashScheduler = startTrashScheduler();

	// Penyapu pesanan dan rekonsiliasi gateway. Default-nya MATI (`BILLING_JOBS_INTERNAL` bawaan false):
	// cron di host memanggil `/api/cron/order-expiry`, `/api/cron/midtrans-reconcile` dan
	// `/api/cron/paywuz-reconcile` lewat `deploy/cron/portofit-cron.sh`. Setel `BILLING_JOBS_INTERNAL=true`
	// hanya kalau tidak ada cron di host; tanpa salah satunya pesanan tidak pernah hangus dan pembayaran
	// yang notifikasinya hilang tidak pernah direkonsiliasi.
	const billingScheduler = env.BILLING_JOBS_INTERNAL
		? (await import("@reactive-resume/api/features/billing/jobs")).startBillingJobs(env.BILLING_JOBS_INTERVAL_MINUTES)
		: { stop: () => {} };
	if (env.BILLING_JOBS_INTERNAL)
		console.info(`[billing] Jobs berjalan tiap ${env.BILLING_JOBS_INTERVAL_MINUTES} menit.`);

	let shuttingDown = false;
	const shutdown = () => {
		if (shuttingDown) return;
		shuttingDown = true;
		// Stop accepting HTTP and scheduled work, then drain both before exiting.
		const httpDrain = new Promise<void>((resolve, reject) => {
			server.close((error) => {
				if (error) reject(error);
				else resolve();
			});
		});
		void Promise.allSettled([httpDrain, careerScheduler.stop(), trashScheduler.stop(), billingScheduler.stop()]).then(
			(results) => {
				const failed = results.some((result) => result.status === "rejected");
				if (failed) console.error("Failed to drain server work during shutdown.");
				process.exit(failed ? 1 : 0);
			},
		);
	};
	process.once("SIGTERM", shutdown);
	process.once("SIGINT", shutdown);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	main().catch((error) => {
		console.error(error);
		process.exit(1);
	});
}
