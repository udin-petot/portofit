import { describe, expect, it } from "vitest";
import { referencePriceIdr } from "./unit-price";

const lamaran = { code: "lamaran", priceIdr: 10_000, items: [{ kind: "application", credits: 1 }] };
const wawancara = { code: "wawancara", priceIdr: 10_000, items: [{ kind: "interview", credits: 1 }] };
const coach = { code: "coach-20", priceIdr: 12_000, items: [{ kind: "coach", credits: 20 }] };
const karierLengkap = {
	code: "karier-lengkap",
	priceIdr: 35_000,
	items: [
		{ kind: "application", credits: 3 },
		{ kind: "interview", credits: 2 },
		{ kind: "coach", credits: 30 },
	],
};
const lamaran3 = { code: "lamaran-3", priceIdr: 27_000, items: [{ kind: "application", credits: 3 }] };
const plans = [lamaran, wawancara, coach, karierLengkap, lamaran3];

describe("referencePriceIdr", () => {
	it("prices a bundle from the unit plans on the page", () => {
		expect(referencePriceIdr(karierLengkap, plans)).toBe(68_000);
		expect(referencePriceIdr(lamaran3, plans)).toBe(30_000);
	});

	it("never strikes out a unit plan, including the AI Assistant pack that sets the AI Assistant price", () => {
		expect(referencePriceIdr(lamaran, plans)).toBeNull();
		expect(referencePriceIdr(coach, plans)).toBeNull();
	});

	it("shows nothing when a unit price is missing or there is no saving", () => {
		expect(referencePriceIdr(karierLengkap, [lamaran, wawancara, karierLengkap])).toBeNull();
		expect(
			referencePriceIdr({ code: "x", priceIdr: 40_000, items: [{ kind: "application", credits: 3 }] }, plans),
		).toBeNull();
	});
});
