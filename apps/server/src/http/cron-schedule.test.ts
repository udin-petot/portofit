import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const app = read("./app.ts");
const script = read("../../../../deploy/cron/portofit-cron.sh");
const crontab = read("../../../../deploy/crontab.example");
const readme = read("../../../../deploy/cron/README.md");

const cronRoutes = [...app.matchAll(/"\/api\/cron\/([a-z-]+)"/g)].map((match) => match[1] ?? "");

// A route the Docker host never calls is a job that never runs when BILLING_JOBS_INTERNAL is off,
// which is its default. Every cron route has to be reachable from the host's script and schedule.
describe("scheduled jobs on the Docker host", () => {
	it("finds the cron routes the server mounts", () => {
		expect(cronRoutes).toEqual(expect.arrayContaining(["order-expiry", "midtrans-reconcile", "paywuz-reconcile"]));
	});

	it.each(cronRoutes)("lets portofit-cron.sh call /api/cron/%s", (job) => {
		expect(script).toContain(`${job}) path="/api/cron/${job}" ;;`);
	});

	it.each(cronRoutes)("schedules %s in the example crontab", (job) => {
		expect(crontab).toMatch(new RegExp(`portofit-cron\\.sh ${job} `));
	});

	it.each(cronRoutes)("documents %s in the deploy README", (job) => {
		expect(readme).toContain(`\`/api/cron/${job}\``);
	});
});
