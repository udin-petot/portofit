import { describe, expect, it } from "vitest";
import { monthYear } from "./security";

const changed = new Date("2026-12-01T10:00:00Z");

describe("monthYear", () => {
	it("prints the Indonesian month name when the app is in Indonesian", () => {
		expect(monthYear(changed, "id-ID")).toBe("Desember 2026");
	});

	it("keeps the English month name for the English locale", () => {
		expect(monthYear(changed, "en-US")).toBe("December 2026");
	});

	it("follows whatever locale it is given instead of the machine's", () => {
		expect(monthYear(changed, "de-DE")).toContain("Dezember");
	});
});
