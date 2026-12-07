import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

type CatalogEntry = { context: string; id: string; translation: string; references: string[] };

const unquote = (lines: string[]) => lines.map((line) => JSON.parse(line.slice(line.indexOf('"')))).join("");

/** Reads the entries of a PO catalog: enough of the format for the checks below, not a full parser. */
function parseCatalog(text: string): CatalogEntry[] {
	const entries: CatalogEntry[] = [];
	for (const block of text.replaceAll("\r\n", "\n").split(/\n\n+/)) {
		const fields: Record<string, string[]> = {};
		const references: string[] = [];
		let current = "";
		for (const line of block.split("\n")) {
			if (line.startsWith("#:")) references.push(...line.slice(2).trim().split(/\s+/));
			else if (line.startsWith("#")) continue;
			else if (/^msg\w+ /.test(line)) {
				current = line.slice(0, line.indexOf(" "));
				fields[current] = [line];
			} else if (line.startsWith('"') && current) fields[current]?.push(line);
		}
		if (!fields.msgid) continue;
		entries.push({
			context: fields.msgctxt ? unquote(fields.msgctxt) : "",
			id: unquote(fields.msgid),
			translation: fields.msgstr ? unquote(fields.msgstr) : "",
			references,
		});
	}
	return entries.filter((entry) => entry.id !== "");
}

const catalog = parseCatalog(readFileSync(fileURLToPath(new URL("../../locales/id-ID.po", import.meta.url)), "utf8"));

describe("id-ID catalog", () => {
	it("lists every message once", () => {
		const seen = new Map<string, number>();
		for (const entry of catalog) {
			const key = `${entry.context}\u0004${entry.id}`;
			seen.set(key, (seen.get(key) ?? 0) + 1);
		}
		expect([...seen].filter(([, count]) => count > 1).map(([key]) => key)).toEqual([]);
	});

	it("translates every message on the public homepage", () => {
		const untranslated = catalog
			.filter((entry) => entry.references.some((reference) => reference.startsWith("src/features/homepage/")))
			.filter((entry) => entry.translation.trim() === "")
			.map((entry) => entry.id);
		expect(untranslated).toEqual([]);
	});

	// Decided 2026-12-04: the product says "kamu" everywhere. The legal pages are written in their own files, not here.
	it("speaks to the user as kamu, never Anda", () => {
		const formal = catalog
			.filter((entry) => /\bAnda\b/.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(formal).toEqual([]);
	});

	// Decided 2026-12-06: Coach is now Asisten AI, one name for the career chat and the editor panel.
	it("names the assistant Asisten AI, never Coach", () => {
		const coach = catalog
			.filter((entry) => /\b[Cc]oach\b/.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(coach).toEqual([]);

		const unnamed = catalog
			.filter((entry) => /\bAI [Aa]ssistant\b/.test(entry.id) && !entry.translation.includes("Asisten AI"))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(unnamed).toEqual([]);
	});

	// Decided 2026-12-07: Settings › AI names the built-in reader "pembaca bawaan"; other strings said "pembaca internal",
	// and enhanced reading had three stiff names ("tingkatkan bacaan", "disempurnakan", "ditingkatkan").
	it("names the built-in reader and enhanced reading one way each", () => {
		const reader = catalog
			.filter((entry) => /built-in reader/i.test(entry.id) && !/pembaca bawaan/i.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(reader).toEqual([]);

		const enhanced = catalog
			.filter((entry) => /enhanced reading/i.test(entry.id) && !/pembaca lanjutan/i.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(enhanced).toEqual([]);
	});

	// The schedule form offers "Cari posisi"; its list row and notices used to call the same schedule "Pencarian peluang".
	it("names the role search after the Cari posisi choice", () => {
		const peluang = catalog
			.filter((entry) => /pencarian peluang/i.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(peluang).toEqual([]);
		expect(catalog.find((entry) => entry.id === "Find roles")?.translation).toBe("Cari posisi");
		expect(catalog.find((entry) => entry.id === "Role search")?.translation).toBe("Pencarian posisi");
	});

	// The Today page is gone; reminders and notices land in Lamaran › Perlu tindakan. "Hari ini" stays only as a date.
	it("sends people to Perlu tindakan, not the old Hari ini page", () => {
		const oldPage = catalog
			.filter((entry) => /\b(to|in) Today\b/.test(entry.id) || /\b(ke|di) Hari ini\b/.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(oldPage).toEqual([]);
	});

	// Decided 2026-12-05: the job a user is after is the one they "incar", as on the homepage; Prepare also said "kejar".
	it("names the job a user is after with one verb", () => {
		const kejar = catalog
			.filter((entry) => /\bkejar\b/.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(kejar).toEqual([]);
	});

	it("speaks to the visitor as kamu on the ATS checker, without machine-translated slips", () => {
		const slips = [/\bAnda\b/, /perpustakaan/, /kehilangan uang/, /mengeluarkan biaya/, /\bPDFs\b/, /resume kamu PDF/];
		const offending = catalog
			.filter((entry) => entry.references.some((reference) => reference.startsWith("src/features/ats-checker/")))
			.filter((entry) => entry.translation.trim() === "" || slips.some((slip) => slip.test(entry.translation)))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(offending).toEqual([]);
	});

	// Decided 2026-12-06: one word for a layout. The menu, footer and gallery said "template" while the editor and the
	// preview said "templat"; the Indonesian copy now says "template" everywhere.
	it("calls a layout a template, never a templat", () => {
		const templat = catalog
			.filter((entry) => /templat/i.test(entry.translation))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(templat).toEqual([]);
	});

	// Decided 2026-12-06: the two paid actions keep two names. Copying a resume to a job is "Salin resume"; the AI
	// package (tailored resume, cover letter, match score) is "Siapkan berkas lamaran", wherever it is named.
	it("names the copy action Salin resume and the AI package Siapkan berkas lamaran", () => {
		const loose = catalog
			.filter((entry) =>
				/\bsiapkan (berkas(?! lamaran)|resume|CV)|\bberkasnya\b|\bpaket ini\b/i.test(entry.translation),
			)
			.filter((entry) => entry.references.some((reference) => !reference.startsWith("src/features/homepage/")))
			.map((entry) => `${entry.id} => ${entry.translation}`);
		expect(loose).toEqual([]);

		const copy = catalog.find(
			(entry) =>
				entry.references.includes("src/features/applications/components/detail/sent-documents.tsx") &&
				/^Copy a resume$/.test(entry.id),
		);
		expect(copy?.translation).toBe("Salin resume");
		expect(catalog.find((entry) => entry.id === "Copy a resume for a job")?.translation).toBe(
			"Salin resume untuk lowongan",
		);

		const card = catalog.find(
			(entry) =>
				entry.references.includes("src/features/billing/credit-dialog.tsx") &&
				entry.id.startsWith("One application credit"),
		);
		expect(card?.translation).toContain("berkas lamaran");
	});
});
