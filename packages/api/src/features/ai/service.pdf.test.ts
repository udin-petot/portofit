import { Buffer } from "node:buffer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";

const generateTextMock = vi.hoisted(() => vi.fn());

vi.mock("@reactive-resume/env/server", () => ({ env: { FLAG_ALLOW_UNSAFE_AI_BASE_URL: false } }));
vi.mock("ai", async (importOriginal) => {
	const actual = await importOriginal<typeof import("ai")>();
	return { ...actual, generateText: generateTextMock };
});

afterEach(() => {
	generateTextMock.mockReset();
});

/** A one-page PDF with one line of text, or none, the way a scan has none. */
function createPdfBase64(text: string): string {
	const stream = text ? `BT /F1 12 Tf 72 720 Td (${text}) Tj ET` : "";
	const objects = [
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
		`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
		"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
	];
	let pdf = "%PDF-1.4\n";
	const offsets = objects.map((body, index) => {
		const offset = pdf.length;
		pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
		return offset;
	});
	const xref = pdf.length;
	pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
	pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
	return Buffer.from(pdf, "latin1").toString("base64");
}

const { aiService } = await import("./service");

const parse = (provider: "openai-compatible" | "anthropic", text: string) =>
	aiService.parsePdf({
		provider,
		model: "test-model",
		apiKey: "test-key",
		baseURL: "https://example.test/v1",
		file: { name: "resume.pdf", data: createPdfBase64(text) },
	});

const sentMessages = () => JSON.stringify(generateTextMock.mock.calls[0]?.[0]?.messages);

// Found 2026-12-22: Yeta answers 400 to a PDF file part, so every PDF import failed after the provider switch while Word,
// which already travelled as text, kept working.
describe("AI PDF parsing", () => {
	it("sends the text layer to an openai-compatible gateway, which may reject file parts", async () => {
		generateTextMock.mockResolvedValue({ text: JSON.stringify(defaultResumeData) });

		await parse("openai-compatible", "Jane Doe Staf Administrasi");

		expect(sentMessages()).toContain("Jane Doe Staf Administrasi");
		expect(sentMessages()).not.toContain('"type":"file"');
	});

	it("tells the user a scan has no text instead of blaming the provider", async () => {
		await expect(parse("openai-compatible", "")).rejects.toMatchObject({ code: "BAD_REQUEST" });
		expect(generateTextMock).not.toHaveBeenCalled();
	});

	it("still attaches the file for providers that read PDFs", async () => {
		generateTextMock.mockResolvedValue({ text: JSON.stringify(defaultResumeData) });

		await parse("anthropic", "Jane Doe");

		expect(sentMessages()).toContain('"type":"file"');
	});
});
