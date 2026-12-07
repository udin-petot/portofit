import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/test";

// A-09: the marketing pages are prerendered and the app starts on the first interaction, then renders the live page
// in place of the static one. That threw away the element a keyboard visitor had focused, and a button pressed before
// the app ran did nothing. Focus now carries over to the same element, and that press is replayed once the app runs.

const appIsLive = (page: Page) =>
	expect
		.poll(() =>
			page
				.getByRole("navigation", { name: "Cerita" })
				.getByRole("button")
				.first()
				.evaluate((element) => Object.keys(element).some((key) => key.startsWith("__reactProps"))),
		)
		.toBe(true);

test.use({ viewport: { width: 1280, height: 800 } });

test("focus stays on the element a keyboard visitor reached before the app ran", async ({ page }) => {
	await page.goto("/?locale=id-ID");
	await page.keyboard.press("Tab");
	await expect(page.locator(":focus")).toHaveText("Lewati ke konten");
	await appIsLive(page);
	await expect(page.locator(":focus")).toHaveText("Lewati ke konten");
});

test("a story nav press made before the app ran still opens its scene", async ({ page }) => {
	await page.goto("/?locale=id-ID");
	const pick = page.getByRole("navigation", { name: "Cerita" }).getByRole("button").nth(1);
	// Focusing from script is not an interaction, so the app is still waiting; the Enter below starts it.
	await pick.focus();
	await page.keyboard.press("Enter");
	await appIsLive(page);
	await expect(page.locator(":focus")).toHaveRole("heading");
	expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});
