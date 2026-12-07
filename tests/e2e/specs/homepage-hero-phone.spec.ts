import { expect, test } from "../fixtures/test";

// M-05: on a phone the first screen showed "Resume-mu, / disesuaikan" and kept "ke lowongan incaranmu." for after a
// scroll, so a visitor who did not scroll read half a sentence. The whole headline shows at once below 900 px.
test.describe("phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	test("the hero shows its whole headline on the first screen", async ({ page }) => {
		await page.goto("/?locale=id-ID");
		const last = page.locator("[data-scene='0'] span:visible", { hasText: "incaranmu" });
		await expect(last).toHaveCSS("opacity", "1");
		const box = await last.boundingBox();
		expect(box && box.y + box.height).toBeLessThanOrEqual(844);
	});
});
