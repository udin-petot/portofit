import { describe, expect, it } from "vitest";
import { templateDesigns } from "../templates";
import { parseResumeData } from "./data";
import { indonesianPreviewResumeData, templatePreviewResumeData } from "./sample-preview-id";

describe("templatePreviewResumeData", () => {
	it("shows the photo on templates drawn around one, so the preview page matches the gallery thumbnail", () => {
		const potret = templatePreviewResumeData("potret");
		const azurill = templatePreviewResumeData("azurill");

		expect(potret.picture.hidden).toBe(false);
		expect(potret.picture.url).toBe("/photos/sample-picture.jpg");
		expect(azurill.picture.hidden).toBe(false);
		expect(templatePreviewResumeData("bersih").picture.hidden).toBe(true);
	});

	it("takes another photo address, for renderers that cannot fetch a site path", () => {
		expect(templatePreviewResumeData("potret", "data:image/jpeg;base64,AA").picture.url).toBe(
			"data:image/jpeg;base64,AA",
		);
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
