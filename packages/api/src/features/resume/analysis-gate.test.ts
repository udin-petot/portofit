import { describe, expect, it } from "vitest";
import { createConcurrencyGate } from "./analysis-gate";

describe("createConcurrencyGate", () => {
	it("runs work up to the limit and rejects the overflow with a retryable error", async () => {
		const gate = createConcurrencyGate(2);
		const releases: (() => void)[] = [];
		const hold = () =>
			gate.run(
				() =>
					new Promise<void>((resolve) => {
						releases.push(resolve);
					}),
			);

		const first = hold();
		const second = hold();

		await expect(gate.run(async () => undefined)).rejects.toMatchObject({ status: 503 });

		for (const release of releases) release();
		await Promise.all([first, second]);

		// The slots come back once the earlier work finishes.
		await expect(gate.run(async () => "ok")).resolves.toBe("ok");
	});

	it("releases the slot when the work throws", async () => {
		const gate = createConcurrencyGate(1);

		await expect(
			gate.run(async () => {
				throw new Error("boom");
			}),
		).rejects.toThrow("boom");

		await expect(gate.run(async () => "ok")).resolves.toBe("ok");
	});
});
