import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as forme from "@formepdf/core";
import { indonesianPreviewResumeData } from "@reactive-resume/schema/resume/sample-preview-id";
import { templateLayouts, templateSchema, withTemplate } from "@reactive-resume/schema/templates";
import { renderResume } from "../src/forme/render";

const catalog = JSON.parse(
	await readFile(new URL("../src/section-title-catalog.json", import.meta.url), "utf8"),
) as Record<string, Record<string, string>>;

const idTitles = catalog["id-ID"] ?? {};
const outDir = resolve(process.argv[2] ?? process.env.TMPDIR ?? ".", "portofit-previews");

await mkdir(outDir, { recursive: true });

const photo = `data:image/jpeg;base64,${(
	await readFile(new URL("../../../apps/web/public/photos/sample-picture.jpg", import.meta.url))
).toString("base64")}`;

/** One-column templates drawn around a photo; every two-column template shows it too. */
const photoTemplates = new Set(["onyx", "persian", "humanist", "potret"]);
/** Templates whose reference layout lists skills as bullets in two columns. */
const twoColumnSkillTemplates = new Set(["tegas", "potret"]);

for (const template of templateSchema.options) {
	// Each preview uses the template's own fonts and accent, as applying it in the builder does.
	const data = withTemplate(structuredClone(indonesianPreviewResumeData), template);
	const showPhoto = templateLayouts[template].columns === 2 || photoTemplates.has(template);
	data.picture = { ...data.picture, hidden: !showPhoto, url: photo };

	if (twoColumnSkillTemplates.has(template)) {
		data.sections.skills.columns = 2;
		data.sections.skills.keywordLayout = "list";
	}

	const { pdf } = await renderResume(forme, {
		data,
		template,
		resolveSectionTitle: (input) =>
			idTitles[input.defaultEnglishTitle ?? ""] ?? input.defaultEnglishTitle ?? input.sectionId,
	});
	await writeFile(resolve(outDir, `${template}.pdf`), pdf);
}

console.log(`Rendered ${templateSchema.options.length} previews to ${outDir}`);
