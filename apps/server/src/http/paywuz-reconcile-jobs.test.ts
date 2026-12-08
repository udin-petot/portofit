import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	run: vi.fn<() => Promise<Record<string, unknown>>>(),
	env: { CRON_SECRET: "synthetic-paywuz-runner-secret-32-characters" as string | undefined },
}));

vi.mock("@reactive-resume/env/server", () => ({ env: mocks.env }));
vi.mock("@reactive-resume/api/features/billing/reconcile-paywuz", () => ({ reconcilePaywuzOrders: mocks.run }));

beforeEach(() => {
	mocks.run.mockReset().mockResolvedValue({ checked: 2, settled: 1 });
	mocks.env.CRON_SECRET = "synthetic-paywuz-runner-secret-32-characters";
});

const call = (headers: Record<string, string> = {}) =>
	new Request("http://localhost:3000/api/cron/paywuz-reconcile", { method: "POST", headers });

describe("paywuz reconcile cron", () => {
	it("hides the route while no secret is configured", async () => {
		mocks.env.CRON_SECRET = undefined;
		const { handlePaywuzReconcile } = await import("./paywuz-reconcile-jobs");

		const response = await handlePaywuzReconcile(call());

		expect(response.status).toBe(404);
		expect(mocks.run).not.toHaveBeenCalled();
	});

	it("rejects a wrong secret", async () => {
		const { handlePaywuzReconcile } = await import("./paywuz-reconcile-jobs");

		const response = await handlePaywuzReconcile(call({ authorization: "Bearer salah" }));

		expect(response.status).toBe(401);
		expect(mocks.run).not.toHaveBeenCalled();
	});

	it("runs the Paywuz reconciliation, not the Midtrans one", async () => {
		const { handlePaywuzReconcile } = await import("./paywuz-reconcile-jobs");

		const response = await handlePaywuzReconcile(
			call({ authorization: "Bearer synthetic-paywuz-runner-secret-32-characters" }),
		);

		expect(response.status).toBe(200);
		expect(mocks.run).toHaveBeenCalledTimes(1);
		expect(await response.json()).toEqual({ checked: 2, settled: 1 });
	});
});
