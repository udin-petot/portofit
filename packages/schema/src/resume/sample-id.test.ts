import { describe, expect, it } from "vitest";
import { parseResumeData } from "./data";
import { indonesianSampleResumeData } from "./sample-id";

describe("indonesian sample", () => {
	it("is a valid resume with every section a new user needs already filled", () => {
		const data = parseResumeData(indonesianSampleResumeData);

		expect(data.basics.name).toBe("Rizky Pratama");
		expect(data.basics.headline).toBe("Staf Administrasi");
		expect(data.basics.email).toContain("@");
		expect(data.summary.content).toContain("Staf administrasi");
		expect(data.sections.experience.items.length).toBeGreaterThanOrEqual(2);
		expect(data.sections.education.items.length).toBeGreaterThanOrEqual(1);
		expect(data.sections.skills.items.length).toBeGreaterThanOrEqual(3);
		expect(data.sections.languages.items.length).toBeGreaterThanOrEqual(2);
		expect(data.sections.projects.items.length).toBeGreaterThanOrEqual(1);
		expect(data.metadata.template).toBe("porygon");
		expect(data.metadata.page.locale).toBe("id-ID");
	});

	// The levels printed under each skill and language were English ("Advanced", "Native") on an Indonesian resume.
	it("writes skill and language levels in Indonesian, as the preview sample does", () => {
		const data = parseResumeData(indonesianSampleResumeData);

		expect(data.sections.skills.items.map((item) => item.proficiency)).toEqual(["Mahir", "Mahir", "Menengah"]);
		expect(data.sections.languages.items.map((item) => item.fluency)).toEqual(["Bahasa ibu", "Menengah"]);
	});

	it("is a copy, so editing one resume never edits the next one", () => {
		const first = parseResumeData(structuredClone(indonesianSampleResumeData));
		first.basics.name = "Nama Lain";

		expect(indonesianSampleResumeData.basics.name).toBe("Rizky Pratama");
	});
});
