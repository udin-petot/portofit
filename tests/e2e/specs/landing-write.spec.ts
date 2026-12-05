import { expect, test } from "../fixtures/test";

// Below 900 px the assistant's comment sits in the page's flow inside a wrapper that clips it while it grows in. The
// wrapper used to end at the card's border, so it cut the bottom and sides off the card's shadow.
test.describe("Write scene on a phone", () => {
	test.use({ reducedMotion: "no-preference", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("leaves the assistant card's shadow room inside its wrapper", async ({ page }) => {
		await page.goto("/");
		// The app adds js-live once it runs; before that the scenes follow a CSS scroll timeline instead.
		await expect(page.locator("html.js-live")).toHaveCount(1);

		// Each check scrolls to 60% of the scene, where the assistant's comment is fully in, then measures.
		const room = async () => {
			await page.evaluate(() => {
				const scene = document.querySelector("#write")?.getBoundingClientRect();
				if (scene) window.scrollBy(0, scene.top + (scene.height - window.innerHeight) * 0.6);
			});
			await page.waitForTimeout(200);
			return page.locator("#write").evaluate((scene) => {
				const comment = scene.querySelector("ul")?.nextElementSibling;
				const card = comment?.children[1];
				if (!comment || !card || getComputedStyle(card).opacity !== "1") return { below: -1, sides: -1 };
				const [outer, inner] = [comment.getBoundingClientRect(), card.getBoundingClientRect()];
				return {
					below: Math.round(outer.bottom - inner.bottom),
					sides: Math.round(Math.min(inner.left - outer.left, outer.right - inner.right)),
				};
			});
		};

		// The shadow is 0 12px 30px -12px: it reaches about 30 px below the card and 18 px to each side.
		await expect.poll(async () => (await room()).below, { timeout: 15_000 }).toBeGreaterThanOrEqual(28);
		expect((await room()).sides).toBeGreaterThanOrEqual(18);
	});
});
