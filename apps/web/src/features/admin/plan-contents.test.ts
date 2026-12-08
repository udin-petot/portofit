import { describe, expect, it } from "vitest";
import { planContentsLabel } from "./plan-contents";

describe("planContentsLabel", () => {
	it("names each kind of a bundle instead of one bare number", () => {
		expect(
			planContentsLabel({
				kind: "bundle",
				credits: 1,
				items: [
					{ kind: "application", credits: 3 },
					{ kind: "interview", credits: 2 },
					{ kind: "coach", credits: 30 },
				],
			}),
		).toBe("3 lamaran · 2 wawancara · 30 pesan");
	});

	it("does not print the bundle's own credits column", () => {
		const label = planContentsLabel({
			kind: "bundle",
			credits: 1,
			items: [
				{ kind: "application", credits: 3 },
				{ kind: "interview", credits: 2 },
			],
		});
		expect(label).not.toContain("1 kredit");
		expect(label).toBe("3 lamaran · 2 wawancara");
	});

	it("keeps the plain count for a single-kind plan", () => {
		expect(planContentsLabel({ kind: "application", credits: 3, items: [{ kind: "application", credits: 3 }] })).toBe(
			"3 kredit",
		);
		expect(planContentsLabel({ kind: "application", credits: 1, items: [{ kind: "application", credits: 1 }] })).toBe(
			"1 kredit",
		);
	});

	it("falls back to the plan's own credits when it has no rows yet", () => {
		expect(planContentsLabel({ kind: "application", credits: 5, items: [] })).toBe("5 kredit");
	});
});
