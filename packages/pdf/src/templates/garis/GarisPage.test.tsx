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
const documentText = async (template: "garis") => {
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

describe("GarisPage", () => {
	it("is registered as the garis template", () => {
		expect(getTemplatePage("garis").name).toBe("GarisPage");
	});

	it("prints the position with its dates over the company and location", async () => {
		const text = await documentText("garis");

		expect(text).toContain(data.basics.name);
		expect(text).toMatch(
			new RegExp(`${escape(job?.position)} ?${escape(job?.period)}${escape(job?.company)}, ${escape(job?.location)}`),
		);
	}, 60_000);
});
