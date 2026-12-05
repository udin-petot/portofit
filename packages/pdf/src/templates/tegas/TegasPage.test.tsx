import type { SectionTitleResolver } from "../../section-title";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createElement } from "react";
import { sampleResumeData } from "@reactive-resume/schema/resume/sample";
import { ResumeDocument } from "../../document";
import { renderToBuffer } from "../../forme/testing";
import { getTemplatePage } from "../../templates";

const resolveSectionTitle: SectionTitleResolver = (input) => input.defaultEnglishTitle ?? input.sectionId;
const data = { ...sampleResumeData, picture: { ...sampleResumeData.picture, hidden: true } };
const [job] = sampleResumeData.sections.experience.items;

/** Every page's text with runs joined and spaces collapsed, so "a" + ", " + "b" reads "a, b". */
const documentText = async (template: "tegas") => {
	const bytes = await renderToBuffer(createElement(ResumeDocument, { data, template, resolveSectionTitle }) as never);
	const loadingTask = getDocument({ data: new Uint8Array(bytes) });
	const document = await loadingTask.promise;
	let text = "";
	for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
		const page = await document.getPage(pageNumber);
		text += (await page.getTextContent()).items.map((item) => ("str" in item ? item.str : "")).join("");
	}
	await loadingTask.destroy();
	return text.replace(/\s+/g, " ");
};

describe("TegasPage", () => {
	it("is registered as the tegas template", () => {
		expect(getTemplatePage("tegas").name).toBe("TegasPage");
	});

	it("prints the company first and the position after a dash", async () => {
		const text = await documentText("tegas");

		expect(text).toContain(data.basics.name.toUpperCase());
		expect(text).toMatch(new RegExp(`${job?.company} ?– ${job?.position}`));
	}, 60_000);
});
