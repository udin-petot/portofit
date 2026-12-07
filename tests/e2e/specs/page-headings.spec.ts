import { createSampleResumeFromDashboard } from "../fixtures/resume";
import { expect, test } from "../fixtures/test";

// D-08: every Prepare page shared the h1 "Prepare", two settings pages had no h1, and the documents page jumped from
// h1 to the cards' h3. Each page's h1 now names it (out of sight where the tabs or the nav already show the page), and
// headings no longer skip a level.
test("each page's h1 names it and headings do not skip a level", async ({ authPage: page }, testInfo) => {
	const pages = [
		["/dashboard/career", /^Persiapan$/],
		["/dashboard/career/knowledge/facts", /^Persiapan ?: Profil Karier$/],
		["/dashboard/career/bank", /^Persiapan ?: Bank soal$/],
		["/dashboard/settings/account", /^Profil dan keamanan$/],
		["/dashboard/settings/preferences", /^Preferensi$/],
	] as const;

	for (const [path, name] of pages) {
		await page.goto(`${path}?locale=id-ID`);
		await expect(page.getByRole("heading", { level: 1 }), path).toHaveAccessibleName(name);
	}

	await createSampleResumeFromDashboard(page, testInfo);
	await page.goto("/dashboard?locale=id-ID");
	await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Dokumen");
	await expect(page.getByRole("heading", { level: 2, name: /E2E Resume/ })).toBeVisible();
	const levels = await page
		.locator("h1, h2, h3, h4, h5, h6")
		.evaluateAll((elements) => elements.map((element) => Number(element.tagName.slice(1))));
	const skips = levels.filter((level, index) => index > 0 && level > (levels[index - 1] ?? 0) + 1);
	expect(levels, JSON.stringify(levels)).toContain(2);
	expect(skips).toEqual([]);
});
