import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import * as forme from "@formepdf/core";
import { act } from "react";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";
import { createResumePdfFile } from "../server";
import { lostCharacters, renderResume } from "./render";

function summaryResume(html: string, font = "Noto Sans", locale = "en-US") {
	const data = structuredClone(defaultResumeData);
	data.picture.hidden = true;
	data.summary.content = html;
	data.metadata.page.locale = locale;
	data.metadata.layout.pages = [{ fullWidth: true, main: ["summary"], sidebar: [] }];
	data.metadata.typography.body.fontFamily = font;
	data.metadata.typography.heading.fontFamily = font;
	return data;
}

// pdftotext ships in two flavours: Poppler reads stdin with "-" for both the input and the output, while
// xpdf (the Windows build on PATH) needs a real file and rejects "-" as the input. Writing the PDF to
// disk and asking for stdout keeps one code path working on both.
async function pdfText(bytes: Uint8Array) {
	const dir = mkdtempSync(join(tmpdir(), "pdf-export-text-"));
	const file = join(dir, "resume.pdf");
	writeFileSync(file, bytes);
	try {
		const read = (extra: string[] = []) =>
			execFileSync("pdftotext", [...extra, "-enc", "UTF-8", file, "-"], { encoding: "utf8" })
				// Directional wrappers and page/line separators are the extractor's, not the PDF's:
				// keep the source marks and joiners.
				.replace(/[\u202A-\u202E]/g, "")
				.replace(/\s+/g, " ");
		// The extractors disagree on glyph order: the default reads in visual order (right for RTL), and
		// "-raw" in content-stream order (right for joined emoji clusters). Both are faithful readings of
		// the same PDF, so a case passes when either reading carries the source text unchanged.
		return [read(), read(["-raw"])];
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

async function exportText(html: string, font = "Noto Sans", locale = "en-US") {
	const data = summaryResume(html, font, locale);
	const file = await act(() => createResumePdfFile({ data, filename: "text.pdf" }));
	// PDF.js ignores /ActualText and infers separators from glyph positions, which corrupts
	// shaped clusters and emoji. Poppler reads the PDF's logical text, including these spans.
	return pdfText(new Uint8Array(await file.arrayBuffer()));
}

it.each([
	["שלום עולם ניסיון עבודה", "Noto Sans Hebrew", "he-IL"],
	["שָׁלוֹם עוֹלָם", "Noto Sans Hebrew", "he-IL"],
	["مرحبا بالعالم مهندس برمجيات", "Noto Sans Arabic", "ar-SA"],
	["مَرْحَبًا بِالْعَالَمِ", "Noto Sans Arabic", "ar-SA"],
	["नमस्ते दुनिया अनुभव कौशल", "Noto Sans Devanagari", "hi-IN"],
	["प्रशिक्षण क्षेत्र दृष्टि क्षत्रिय", "Noto Sans Devanagari", "hi-IN"],
	["日本語の履歴書 職務経験", "Noto Sans JP", "ja-JP"],
	["Hello 💻 engineer 🚀 coding 😀", "Noto Sans", "en-US"],
	["Family 👨‍👩‍👧‍👦 love 👩‍❤️‍💋‍👩 ❤️", "Noto Sans", "en-US"],
	["LessPass 6.1k⭐★ rated ★★★☆☆", "IBM Plex Sans", "en-US"],
] as const)("preserves exported Unicode text: %s", { timeout: 60_000 }, async (text, font, locale) => {
	const readings = await exportText(`<p>${text}</p>`, font, locale);
	expect(readings.some((reading) => reading.includes(text))).toBe(true);
});

it.each(["span", "em", "a"])(
	"preserves word separators inside unmarked inline %s",
	{ timeout: 60_000 },
	async (tag) => {
		const readings = await exportText(
			`<p>Hello<${tag}${tag === "a" ? ' href="https://example.com"' : ""}> world</${tag}></p>`,
		);
		expect(readings.some((reading) => reading.includes("Hello world"))).toBe(true);
	},
);

it('exports characters no font can draw as "?" and names them', { timeout: 60_000 }, async () => {
	const readings = await exportText("<p>Unsupported \u{10FFFF}</p>");
	expect(readings.some((reading) => reading.includes("Unsupported ?"))).toBe(true);
	const result = await act(() => renderResume(forme, { data: summaryResume("<p>Unsupported \u{10FFFF}</p>") }));
	expect(lostCharacters(result.warnings)).toEqual([expect.stringContaining("U+10FFFF")]);
});
