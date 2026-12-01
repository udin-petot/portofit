import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startBillingJobs, type BillingJob, type BillingJobResult } from "./jobs";

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

function ok(job: BillingJob): BillingJobResult {
	return { job, status: "sukses", detail: {} };
}

describe("startBillingJobs", () => {
	it("menjalankan kedua job pada putaran pertama setelah jeda boot", async () => {
		const runner = vi.fn(async (job: BillingJob) => ok(job));
		const scheduler = startBillingJobs(5, runner);

		await vi.advanceTimersByTimeAsync(20_000);

		expect(runner.mock.calls.map(([job]) => job)).toEqual(["expiry", "reconcile"]);
		scheduler.stop();
	});

	it("tidak menumpuk putaran saat putaran sebelumnya belum selesai", async () => {
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const runner = vi.fn(async (job: BillingJob) => {
			await gate;
			return ok(job);
		});
		const scheduler = startBillingJobs(1, runner);

		await vi.advanceTimersByTimeAsync(20_000);
		await vi.advanceTimersByTimeAsync(120_000);
		// Putaran pertama masih tertahan di job pertama; putaran berikutnya dilewati.
		expect(runner).toHaveBeenCalledTimes(1);

		release();
		await vi.advanceTimersByTimeAsync(120_000);
		expect(runner.mock.calls.length).toBeGreaterThanOrEqual(4);
		scheduler.stop();
	});

	it("berhenti menjalankan job setelah stop", async () => {
		const runner = vi.fn(async (job: BillingJob) => ok(job));
		const scheduler = startBillingJobs(1, runner);

		scheduler.stop();
		await vi.advanceTimersByTimeAsync(200_000);

		expect(runner).not.toHaveBeenCalled();
	});

	it("kegagalan satu job tidak menghentikan job berikutnya", async () => {
		const runner = vi.fn(async (job: BillingJob) => ({ job, status: "gagal" as const, detail: {} }));
		const scheduler = startBillingJobs(5, runner);

		await vi.advanceTimersByTimeAsync(20_000);

		expect(runner).toHaveBeenCalledTimes(2);
		scheduler.stop();
	});
});
