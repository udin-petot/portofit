import { describe, expect, it } from "vitest";
import { hiddenTemplates, listedTemplates, templateChoices, templateLayouts, templateSchema } from "./templates";

describe("template registry", () => {
	it("includes the Phase 1 templates", () => {
		expect(templateSchema.options).toEqual(expect.arrayContaining(["swiss", "compact", "studio"]));
	});

	it("keeps one-column templates ATS-safe and Studio two-column", () => {
		expect(templateLayouts.swiss).toMatchObject({ columns: 1, atsSafe: true });
		expect(templateLayouts.compact).toMatchObject({ columns: 1, atsSafe: true });
		expect(templateLayouts.studio).toMatchObject({ columns: 2, sidebarSide: "left", atsSafe: false });
		for (const id of ["timeline", "banner", "technical", "academic", "humanist"] as const) {
			expect(templateLayouts[id]).toMatchObject({ columns: 1, atsSafe: true });
		}
	});
});

describe("listed templates", () => {
	const hidden = [
		"compact",
		"swiss",
		"technical",
		"scizor",
		"rhyhorn",
		"meowth",
		"smeargle",
		"lapras",
		"ditto",
		"glalie",
		"bronzor",
		"rapi",
	];

	it("lists 22 templates and leaves out the 12 near-duplicates", () => {
		expect(listedTemplates).toHaveLength(22);
		expect([...hiddenTemplates].toSorted()).toEqual(hidden.toSorted());
		for (const id of hidden) expect(listedTemplates).not.toContain(id);
	});

	it("still offers a hidden template to a resume that already uses it", () => {
		expect(templateChoices("swiss")).toContain("swiss");
		expect(templateChoices("swiss")).toHaveLength(23);
		expect(templateChoices("formal")).toEqual(listedTemplates);
	});

	it("keeps every hidden template valid, so older resumes still parse", () => {
		for (const id of hidden) expect(templateSchema.safeParse(id).success).toBe(true);
	});
});
