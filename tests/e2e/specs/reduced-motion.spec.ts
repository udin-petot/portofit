import { expect, test } from "../fixtures/test";

// A visitor who asked the system for less motion should get one screen per scene, not twenty-eight screens of
// scroll-driven story. The scenes' heights are utilities that beat `motion-reduce:`, so the rule lives in landing.css.
test.describe("reduced motion", () => {
	test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });

	test("collapses every pinned scene to one screen", async ({ page }) => {
		await page.goto("/");

		const scrollHeight = async () => Number(await page.evaluate("document.documentElement.scrollHeight"));
		const pinnedHeights = async () => {
			const scenes = page.locator("[data-scene][data-pin]");
			const boxes = [];
			for (let index = 0; index < (await scenes.count()); index += 1) {
				const box = await scenes.nth(index).boundingBox();
				boxes.push(Math.round(box?.height ?? 0));
			}
			return boxes;
		};

		// Normal motion: about 22,500 px. With reduced motion each of the seven pinned scenes is one screen.
		await expect.poll(scrollHeight, { timeout: 10_000 }).toBeLessThan(14_000);
		await expect.poll(pinnedHeights, { timeout: 10_000 }).toEqual([800, 800, 800, 800, 800, 800, 800]);
	});
});
