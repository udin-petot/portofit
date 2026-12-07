import { createSampleResumeFromDashboard } from "../fixtures/resume";
import { expect, test } from "../fixtures/test";

// D-21: at 1280 the Design nav ran past its panel, so "Advanced" sat cut off behind a scroll with no cue, and the
// reorder hint and the sidebar's ⌘K showed Mac keys on Windows. Every group now shows, and the hints name the
// reader's own keys.
test("the Design nav fits its panel and the key hints name this computer's keys", async ({
	authPage: page,
}, testInfo) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await createSampleResumeFromDashboard(page, testInfo);
	await page.goto(`${page.url().split("?")[0]}?locale=id-ID`);

	const isMac = await page.evaluate(() => navigator.platform.toLowerCase().includes("mac"));
	await expect(page.getByText(isMac ? "· ⌥↑↓" : "· Alt+↑↓")).toBeVisible();

	await page.getByRole("tab", { name: "Desain" }).click();
	const nav = page.getByRole("navigation", { name: "Kelompok desain" });
	await expect(nav.getByRole("button", { name: "Canggih" })).toBeVisible();
	const fits = await nav.evaluate((element) => {
		const box = element.getBoundingClientRect();
		return [...element.querySelectorAll("button")].every((button) => {
			const rect = button.getBoundingClientRect();
			return rect.left >= box.left && rect.right <= box.right;
		});
	});
	expect(fits).toBe(true);

	// The sidebar shortcut reads Ctrl K off a Mac, and its label still fits on one line beside it.
	await page.goto("/dashboard?locale=id-ID");
	const search = page.getByRole("button", { name: "Cari atau jalankan…" });
	await expect(search.locator("kbd")).toHaveText(isMac ? "⌘K" : "Ctrl K");
	await expect(search).toHaveAttribute("aria-keyshortcuts", isMac ? "Meta+K" : "Control+K");
	const label = search.locator("span.flex-1");
	expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});
