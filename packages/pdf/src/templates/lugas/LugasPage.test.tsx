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
const documentText = async (template: "lugas") => {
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

const escape = (value: string | undefined) => (value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

describe("LugasPage", () => {
	it("is registered as the lugas template", () => {
		expect(getTemplatePage("lugas").name).toBe("LugasPage");
	});

	it("puts the summary in the header, the position over the company and skills in a table", async () => {
		const text = await documentText("lugas");
		const summary = data.summary.content.replace(/<[^>]+>/g, "").slice(0, 40);

		expect(text).toContain(data.basics.name);
		expect(text.indexOf(summary)).toBeGreaterThan(-1);
		expect(text.indexOf(summary)).toBeLessThan(text.indexOf("Experience"));
		expect(text).not.toContain("Summary");
		expect(text.indexOf(job?.position ?? "")).toBeLessThan(text.indexOf(`${job?.company}, ${job?.location}`));
		expect(text).toMatch(new RegExp(`${escape(skill?.name)} ?${escape(skill?.keywords.join(", "))}`));
	}, 60_000);
});
