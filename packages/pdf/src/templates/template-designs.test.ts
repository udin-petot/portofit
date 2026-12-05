import { describe, expect, it } from "vitest";
import { getWebFont } from "@reactive-resume/fonts";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";
import { applyTemplateDesign, templateDesigns, templateSchema } from "@reactive-resume/schema/templates";
import { contrastOnWhite } from "@reactive-resume/utils/color";

describe("template designs", () => {
	it("give every template typefaces the font list carries in the weights it uses", () => {
		for (const template of templateSchema.options) {
			const { heading, body } = templateDesigns[template];
			const headingFont = getWebFont(heading.fontFamily);
			const bodyFont = getWebFont(body.fontFamily);

			expect(headingFont?.weights, `${template} heading`).toContain(heading.fontWeight);
			expect(bodyFont?.weights, `${template} body`).toEqual(expect.arrayContaining(["400", "700"]));
		}
	});

	it("keep every accent readable on white", () => {
		for (const template of templateSchema.options) {
			expect(contrastOnWhite(templateDesigns[template].primary), template).toBeGreaterThanOrEqual(4.5);
		}
	});

	it("change only the typefaces and the accent color", () => {
		const metadata = structuredClone(defaultResumeData.metadata);
		metadata.typography.heading.fontSize = 17;
		metadata.typography.body.lineHeight = 1.6;
		metadata.design.colors.text = "rgba(20, 20, 20, 1)";
		const before = structuredClone(metadata);

		applyTemplateDesign(metadata, "timeline");

		expect(metadata.typography.heading).toEqual({
			...before.typography.heading,
			fontFamily: "Lato",
			fontWeights: ["700"],
		});
		expect(metadata.typography.body).toEqual({
			...before.typography.body,
			fontFamily: "Lato",
			fontWeights: ["400", "700"],
		});
		expect(metadata.design.colors).toEqual({ ...before.design.colors, primary: "rgba(15, 118, 110, 1)" });
		expect({ ...metadata, typography: before.typography, design: before.design }).toEqual(before);
	});
});
