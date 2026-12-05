import { describe, expect, it } from "vitest";
import { labelClass } from "./ui";

describe("homepage labels", () => {
	it("keeps the smallest label readable at 12 px", () => {
		expect(labelClass).toContain("text-xs");
	});
});
