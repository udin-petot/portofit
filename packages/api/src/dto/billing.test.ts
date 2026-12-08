import { describe, expect, it } from "vitest";
import { billingDto } from "./billing";

const updatePlan = billingDto.adminUpdatePlan.input;

describe("admin plan update input", () => {
	// A plan sold for Rp 0 hands its credits over for free. The console refuses it, and so must the API,
	// which an admin key can call directly.
	it("refuses a price of zero or less", () => {
		expect(updatePlan.safeParse({ code: "lamaran", priceIdr: 0 }).success).toBe(false);
		expect(updatePlan.safeParse({ code: "lamaran", priceIdr: -5_000 }).success).toBe(false);
	});

	it("takes a positive price, and other fields without one", () => {
		expect(updatePlan.parse({ code: "lamaran", priceIdr: 5_000 })).toMatchObject({ priceIdr: 5_000 });
		expect(updatePlan.parse({ code: "lamaran", active: false })).toEqual({ code: "lamaran", active: false });
	});
});
