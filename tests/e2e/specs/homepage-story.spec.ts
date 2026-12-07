import { expect, test } from "../fixtures/test";

// A-08: picking a scene in the story nav scrolled to it but left keyboard focus behind, so the next Tab started over
// from the header. Focus now lands on the scene's heading, once the scene has mounted.
test("the story nav moves focus to the scene it opens", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/?locale=id-ID");
	const nav = page.getByRole("navigation", { name: "Cerita" });
	const pick = nav.getByRole("button").nth(1);

	// The prerendered page starts the app on the first interaction; a keyboard visitor's first Tab does that.
	await page.keyboard.press("Tab");
	await expect
		.poll(() => pick.evaluate((element) => Object.keys(element).some((key) => key.startsWith("__reactProps"))))
		.toBe(true);

	await pick.focus();
	await page.keyboard.press("Enter");

	const focused = page.locator(":focus");
	await expect(focused).toHaveRole("heading");
	const scene = await focused.evaluate((element) => element.closest("[data-scene]")?.getAttribute("data-scene"));
	expect(Number(scene)).toBeGreaterThan(0);
	await page.keyboard.press("Tab");
	const next = await page.evaluate(() => document.activeElement?.closest("[data-scene]")?.getAttribute("data-scene"));
	expect(Number(next)).toBeGreaterThanOrEqual(Number(scene));
});
