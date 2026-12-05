import { describe, expect, it } from "vitest";
import { templateDesigns, templateSchema } from "../templates";
import { parseResumeData } from "./data";
import { indonesianPreviewResumeData, templatePreviewResumeData } from "./sample-preview-id";

describe("templatePreviewResumeData", () => {
	it("hides the photo on every template, since PortoFit users rarely put one on their CV", () => {
		for (const template of templateSchema.options) {
			expect(templatePreviewResumeData(template).picture.hidden, template).toBe(true);
		}
	});

	it("lists skills in two columns where the template's reference does", () => {
		const tegas = templatePreviewResumeData("tegas");

		expect(tegas.sections.skills.columns).toBe(2);
		expect(tegas.sections.skills.keywordLayout).toBe("list");
		expect(templatePreviewResumeData("lugas").sections.skills.columns).toBe(
			indonesianPreviewResumeData.sections.skills.columns,
		);
	});

	it("applies the template with its own fonts and accent, and leaves the shared sample untouched", () => {
		const data = parseResumeData(templatePreviewResumeData("lugas"));

		expect(data.metadata.template).toBe("lugas");
		expect(data.metadata.typography.body.fontFamily).toBe(templateDesigns.lugas.body.fontFamily);
		expect(data.metadata.design.colors.primary).toBe(templateDesigns.lugas.primary);
		expect(indonesianPreviewResumeData.picture.hidden).toBe(true);
		expect(indonesianPreviewResumeData.metadata.template).toBe("porygon");
	});
});
