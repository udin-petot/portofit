import { describe, expect, it } from "vitest";
import { templateSchema } from "@reactive-resume/schema/templates";
import { templates } from "./data";

describe("template metadata", () => {
	it("covers every template id", () => {
		expect(Object.keys(templates).sort()).toEqual([...templateSchema.options].sort());
	});

	it("puts the Indonesian ATS templates first, then the newer ones", () => {
		expect(Object.keys(templates).slice(0, 13)).toEqual([
			"formal",
			"klasik",
			"tegas",
			"lugas",
			"garis",
			"potret",
			"swiss",
			"compact",
			"timeline",
			"banner",
			"technical",
			"academic",
			"humanist",
		]);
		for (const id of [
			"formal",
			"klasik",
			"tegas",
			"lugas",
			"garis",
			"potret",
			"swiss",
			"compact",
			"timeline",
			"banner",
			"technical",
			"academic",
			"humanist",
		] as const) {
			expect(templates[id].name).toBeTruthy();
			expect(templates[id].imageUrl).toBe(`/templates/webp/${id}.webp`);
		}
		// Rapi dan Bersih memakai gaya yang sudah ada, jadi hanya gaya asli yang harus sama dengan id-nya.
		for (const id of ["swiss", "compact", "studio", "timeline", "banner", "technical", "academic", "humanist"] as const)
			expect(templates[id].style).toBe(id);
	});
});
