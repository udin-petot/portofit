/**
 * Turns the template preview PDFs into the page images /templates/<id> shows, and records each template's page count.
 * It also refreshes the other copies of each preview from the same render, so none of them drifts from the sample:
 * the PDF (templates/pdf), the gallery card (templates/webp and templates/jpg, 510 × 720) and the homepage thumbnail
 * (templates/thumb, 298 × 420), all from page 1.
 *
 * The preview page used to put the PDF in an iframe, which phones cannot show (Chrome on Android has no inline PDF
 * viewer). Images work everywhere. Run after changing a template or the preview sample:
 *
 *   pnpm --filter @reactive-resume/pdf previews <dir>
 *   pnpm --filter @reactive-resume/tooling templates:pages <dir>/portofit-previews
 *
 * Pages are rendered with pdf.js in Chromium at 1020 px wide, twice the gallery card, which stays sharp on a phone.
 */
import { copyFile, readdir, readFile, rm, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const WIDTH = 1020;
const QUALITY = 0.82;

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const source = process.argv[2];
if (!source) throw new Error("Pass the folder the previews script wrote, e.g. <dir>/portofit-previews.");

const publicDir = join(root, "apps/web/public/templates");
const outDir = join(publicDir, "pages");
// Page 1 at the sizes the gallery cards and the homepage use.
const copies = [
	{ dir: "webp", width: 510, height: 720, type: "image/webp", quality: QUALITY },
	{ dir: "jpg", width: 510, height: 720, type: "image/jpeg", quality: 0.85 },
	{ dir: "thumb", width: 298, height: 420, type: "image/webp", quality: QUALITY },
];
const countsFile = join(root, "apps/web/src/features/templates/preview-pages.ts");

// pdf.js is the web app's dependency; borrow it rather than adding a second copy to tooling.
const pdfjsDir = dirname(createRequire(join(root, "apps/web/package.json")).resolve("pdfjs-dist/package.json"));
const files = {
	"/pdf.mjs": join(pdfjsDir, "build/pdf.min.mjs"),
	"/pdf.worker.mjs": join(pdfjsDir, "build/pdf.worker.min.mjs"),
};

const templates = (await readdir(source))
	.filter((name) => name.endsWith(".pdf"))
	.map((name) => name.slice(0, -4))
	.sort();
if (templates.length === 0) throw new Error(`No PDFs in ${source}.`);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.route("http://previews.local/**", async (route) => {
	const path = new URL(route.request().url()).pathname;
	if (path === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>previews</title>" });
	const file = files[path];
	if (!file) return route.fulfill({ status: 404 });
	return route.fulfill({ contentType: "text/javascript", body: await readFile(file) });
});
await page.goto("http://previews.local/");

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const counts = {};
for (const template of templates) {
	const pdf = (await readFile(join(source, `${template}.pdf`))).toString("base64");
	const images = await page.evaluate(
		async ({ pdf, width, quality, copies }) => {
			const pdfjs = await import("/pdf.mjs");
			pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.mjs";
			const data = Uint8Array.from(atob(pdf), (char) => char.charCodeAt(0));
			const document_ = await pdfjs.getDocument({ data }).promise;
			const out = [];
			for (let number = 1; number <= document_.numPages; number += 1) {
				const pdfPage = await document_.getPage(number);
				const viewport = pdfPage.getViewport({ scale: width / pdfPage.getViewport({ scale: 1 }).width });
				const canvas = document.createElement("canvas");
				canvas.width = Math.round(viewport.width);
				canvas.height = Math.round(viewport.height);
				const context = canvas.getContext("2d");
				context.fillStyle = "#fff";
				context.fillRect(0, 0, canvas.width, canvas.height);
				await pdfPage.render({ canvasContext: context, viewport }).promise;
				out.push(canvas.toDataURL("image/webp", quality));
				if (number === 1) {
					for (const copy of copies) {
						const small = document.createElement("canvas");
						small.width = copy.width;
						small.height = copy.height;
						const smallContext = small.getContext("2d");
						smallContext.imageSmoothingQuality = "high";
						smallContext.drawImage(canvas, 0, 0, copy.width, copy.height);
						copy.data = small.toDataURL(copy.type, copy.quality);
					}
				}
			}
			return { pages: out, copies };
		},
		{ pdf, width: WIDTH, quality: QUALITY, copies },
	);

	const decode = (dataUrl) => Buffer.from(dataUrl.split(",")[1], "base64");
	for (const [index, image] of images.pages.entries()) {
		await writeFile(join(outDir, `${template}-${index + 1}.webp`), decode(image));
	}
	for (const copy of images.copies) {
		await writeFile(join(publicDir, copy.dir, `${template}.${copy.dir === "jpg" ? "jpg" : "webp"}`), decode(copy.data));
	}
	await copyFile(join(source, `${template}.pdf`), join(publicDir, "pdf", `${template}.pdf`));
	counts[template] = images.pages.length;
	console.log(`${template}: ${images.pages.length} page(s)`);
}
await browser.close();

const lines = templates.map((template) => `\t${template}: ${counts[template]},`).join("\n");
await writeFile(
	countsFile,
	`import type { Template } from "@reactive-resume/schema/templates";

// Generated by tooling/templates/preview-pages.mjs: how many page images /templates/<id> shows for each template.
export const previewPageCounts = {
${lines}
} as const satisfies Record<Template, number>;
`,
);
console.log(`Wrote ${templates.length} templates to ${outDir} and ${countsFile}`);
