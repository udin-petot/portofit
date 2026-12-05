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
const [skill] = sampleResumeData.sections.skills.items;

/** Every page's text with runs joined and spaces collapsed, so "a" + ", " + "b" reads "a, b". */
const documentText = async (template: "klasik") => {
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

describe("KlasikPage", () => {
	it("is registered as the klasik template", () => {
		expect(getTemplatePage("klasik").name).toBe("KlasikPage");
	});

	it("renders company, position and skills as Category: items", async () => {
		const text = await documentText("klasik");

		expect(text).toContain(data.basics.name.toUpperCase());
		expect(text).toContain(job?.company);
		expect(text).toContain(job?.position);
		expect(text).toContain(`${skill?.name}: ${skill?.keywords.join(", ")}`);
	}, 60_000);
});
