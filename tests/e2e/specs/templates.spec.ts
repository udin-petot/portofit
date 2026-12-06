import { expect, test } from "../fixtures/test";

// A template preview used to put the sample PDF in an iframe. Chrome on Android has no inline PDF viewer, so phones got
// "This content is blocked" and saw no template at all; desktop DevTools' phone mode still has the viewer, which hid
// it. Headless Chromium has no PDF viewer either, so these tests stand in for the phone. The preview now shows each
// page as an image.
test.describe("template preview on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("shows the sample resume without a PDF viewer", async ({ page }) => {
		await page.goto("/templates/formal");

		const first = page.getByRole("img", { name: "Formal template, page 1" });
		await expect(first).toBeVisible();
		await expect.poll(() => first.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
		await expect(page.locator("iframe")).toHaveCount(0);
	});

	test("shows every page of a two-page sample", async ({ page }) => {
		await page.goto("/templates/klasik");

		await expect(page.getByRole("img", { name: /^Klasik template, page \d$/ })).toHaveCount(2);
	});
});
