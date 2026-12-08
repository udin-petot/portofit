import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

/**
 * Applies every migration to an empty database the way `pnpm db:migrate` does, without the
 * `--ignore-conflicts` escape hatch CI used to pass. That flag hid a snapshot fork: two sibling snapshots each
 * declared `ai_quota_usage`, so drizzle read the order as non-commutative and refused a fresh install.
 *
 * Needs a Postgres server it may create a database on:
 *   MIGRATE_CHECK_URL=postgresql://postgres:postgres@127.0.0.1:55432/postgres pnpm --filter @reactive-resume/db db:check-fresh
 */
const serverUrl = process.env.MIGRATE_CHECK_URL;
if (!serverUrl) {
	console.error("Set MIGRATE_CHECK_URL to a Postgres server this script may create a database on.");
	process.exit(2);
}

const base = serverUrl.replace(/\/[^/]*$/, "");
const database = `migrate_check_${Date.now()}`;
const admin = new Pool({ connectionString: `${base}/postgres` });

await admin.query(`CREATE DATABASE ${database}`);
try {
	const command = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
	const result = spawnSync(command, ["exec", "drizzle-kit", "migrate"], {
		cwd: fileURLToPath(new URL("..", import.meta.url)),
		encoding: "utf8",
		env: { ...process.env, DATABASE_URL: `${base}/${database}` },
		// Windows resolves pnpm through a .cmd shim; node only spawns it with a shell. The warning that
		// comes with it is harmless here: no argument is user input.
		shell: process.platform === "win32",
	});
	const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
	if (result.status !== 0) {
		console.error(output.trim());
		throw new Error(`migrations failed with exit code ${result.status}`);
	}
	console.log("Migrations applied to a fresh database without --ignore-conflicts.");
} finally {
	await admin.query(`DROP DATABASE IF EXISTS ${database}`);
	await admin.end();
}
