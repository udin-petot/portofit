import { createSampleResumeFromDashboard } from "../fixtures/resume";
import { expect, test } from "../fixtures/test";

// D-18, decided 2026-12-04: the Projects section offered "Impor dari GitHub", which suits few job seekers here and
// read as a developer tool. It is hidden; adding a project by hand stays.
test("the Projects section offers no GitHub import", async ({ authPage: page }, testInfo) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await createSampleResumeFromDashboard(page, testInfo);
	await page.goto(`${page.url().split("?")[0]}?locale=id-ID`);

	await page.getByRole("button", { name: "Buka Proyek" }).click();
	await expect(page.getByRole("button", { name: "Tambahkan proyek" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Impor dari GitHub" })).toHaveCount(0);
});
