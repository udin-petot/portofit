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

	it("shows plain descriptive names, not the ids inherited from upstream", () => {
		// Ids stay as they are because saved resumes store them; only the name people see changes.
		expect({
			azurill: templates.azurill.name,
			bronzor: templates.bronzor.name,
			chikorita: templates.chikorita.name,
			ditgar: templates.ditgar.name,
			ditto: templates.ditto.name,
			gengar: templates.gengar.name,
			glalie: templates.glalie.name,
			kakuna: templates.kakuna.name,
			lapras: templates.lapras.name,
			leafish: templates.leafish.name,
			meowth: templates.meowth.name,
			onyx: templates.onyx.name,
			persian: templates.persian.name,
			pikachu: templates.pikachu.name,
			porygon: templates.porygon.name,
			rhyhorn: templates.rhyhorn.name,
			scizor: templates.scizor.name,
			smeargle: templates.smeargle.name,
		}).toEqual({
			azurill: "Jejak",
			bronzor: "Indeks",
			chikorita: "Panel",
			ditgar: "Kontras",
			ditto: "Warta",
			gengar: "Blok",
			glalie: "Anggun",
			kakuna: "Simetris",
			lapras: "Kotak",
			leafish: "Teduh",
			meowth: "Sebaris",
			onyx: "Polos",
			persian: "Korporat",
			pikachu: "Sorot",
			porygon: "Formulir",
			rhyhorn: "Lapang",
			scizor: "Tajam",
			smeargle: "Majalah",
		});

		// The homepage calls the full-width band look "Spanduk"; the editor listed the same template as "Banner", next to
		// Indonesian names. The six English names now read in Indonesian too; Swiss, Studio and Formal read the same.
		expect({
			compact: templates.compact.name,
			timeline: templates.timeline.name,
			banner: templates.banner.name,
			technical: templates.technical.name,
			academic: templates.academic.name,
			humanist: templates.humanist.name,
		}).toEqual({
			compact: "Ringkas",
			timeline: "Lini Masa",
			banner: "Spanduk",
			technical: "Teknis",
			academic: "Akademik",
			humanist: "Humanis",
		});

		const names = Object.values(templates).map((metadata) => metadata.name);
		expect(new Set(names).size).toBe(names.length);
	});
});
