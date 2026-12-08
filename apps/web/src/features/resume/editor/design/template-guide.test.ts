import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { templates } from "../../../../dialogs/resume/template/data";

const guide = readFileSync(
	fileURLToPath(new URL("../../../../../../../docs/guides/choosing-a-template.mdx", import.meta.url)),
	"utf8",
);

describe("choosing-a-template guide", () => {
	// The guide listed the Pokémon-era names long after the gallery switched to Indonesian ones, so a
	// reader could search the app for "Azurill" and find nothing.
	it("names every template the way the gallery names it", () => {
		const missing = Object.values(templates)
			.map((template) => template.name)
			.filter((name) => !guide.includes(`| ${name}`));
		expect(missing).toEqual([]);
	});

	it("does not keep the old names in its comparison table", () => {
		const retired = ["Azurill", "Bronzor", "Chikorita", "Ditgar", "Gengar", "Leafish", "Onyx", "Pikachu", "Porygon"];
		const stillListed = retired.filter((name) => new RegExp(`^\\| ${name}\\s`, "m").test(guide));
		expect(stillListed).toEqual([]);
	});
});
