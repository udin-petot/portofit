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
		// The default reading is the one every case must pass. "-raw" (content-stream order) is kept only for
		// the joined emoji cluster below; see JOINED_EMOJI.
		return { visual: read(), raw: read(["-raw"]) };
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

// xpdf (the Windows build) splits zero-width-joiner emoji clusters in its default visual-order reading,
// while its "-raw" reading keeps them; for Hebrew and Arabic it is the other way round, so "-raw" cannot
// replace the default. Only this case may pass on the content-stream reading.
const JOINED_EMOJI = "Family 👨‍👩‍👧‍👦 love 👩‍❤️‍💋‍👩 ❤️";

it.each([
	["שלום עולם ניסיון עבודה", "Noto Sans Hebrew", "he-IL"],
	["שָׁלוֹם עוֹלָם", "Noto Sans Hebrew", "he-IL"],
	["مرحبا بالعالم مهندس برمجيات", "Noto Sans Arabic", "ar-SA"],
	["مَرْحَبًا بِالْعَالَمِ", "Noto Sans Arabic", "ar-SA"],
	["नमस्ते दुनिया अनुभव कौशल", "Noto Sans Devanagari", "hi-IN"],
	["प्रशिक्षण क्षेत्र दृष्टि क्षत्रिय", "Noto Sans Devanagari", "hi-IN"],
	["日本語の履歴書 職務経験", "Noto Sans JP", "ja-JP"],
	["Hello 💻 engineer 🚀 coding 😀", "Noto Sans", "en-US"],
	[JOINED_EMOJI, "Noto Sans", "en-US"],
	["LessPass 6.1k⭐★ rated ★★★☆☆", "IBM Plex Sans", "en-US"],
] as const)("preserves exported Unicode text: %s", { timeout: 60_000 }, async (text, font, locale) => {
	const { visual, raw } = await exportText(`<p>${text}</p>`, font, locale);
	const accepted = text === JOINED_EMOJI ? [visual, raw] : [visual];
	expect(accepted).toContainEqual(expect.stringContaining(text));
});

it.each(["span", "em", "a"])(
	"preserves word separators inside unmarked inline %s",
	{ timeout: 60_000 },
	async (tag) => {
		const { visual } = await exportText(
			`<p>Hello<${tag}${tag === "a" ? ' href="https://example.com"' : ""}> world</${tag}></p>`,
		);
		expect(visual).toContain("Hello world");
	},
);

it('exports characters no font can draw as "?" and names them', { timeout: 60_000 }, async () => {
	const { visual } = await exportText("<p>Unsupported \u{10FFFF}</p>");
	expect(visual).toContain("Unsupported ?");
	const result = await act(() => renderResume(forme, { data: summaryResume("<p>Unsupported \u{10FFFF}</p>") }));
	expect(lostCharacters(result.warnings)).toEqual([expect.stringContaining("U+10FFFF")]);
});
