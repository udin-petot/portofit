import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as forme from "@formepdf/core";
import { indonesianSampleResumeData } from "@reactive-resume/schema/resume/sample-id";
import { templateSchema } from "@reactive-resume/schema/templates";
import { renderResume } from "../src/forme/render";

const catalog = JSON.parse(
	await readFile(new URL("../src/section-title-catalog.json", import.meta.url), "utf8"),
) as Record<string, Record<string, string>>;

const idTitles = catalog["id-ID"] ?? {};
const outDir = resolve(process.argv[2] ?? process.env.TMPDIR ?? ".", "portofit-previews");

await mkdir(outDir, { recursive: true });

const data = {
	...indonesianSampleResumeData,
	picture: { ...indonesianSampleResumeData.picture, hidden: true },
};

for (const template of templateSchema.options) {
	const { pdf } = await renderResume(forme, {
		data,
		template,
		resolveSectionTitle: (input) =>
			idTitles[input.defaultEnglishTitle ?? ""] ?? input.defaultEnglishTitle ?? input.sectionId,
	});
	await writeFile(resolve(outDir, `${template}.pdf`), pdf);
}

console.log(`Rendered ${templateSchema.options.length} previews to ${outDir}`);
