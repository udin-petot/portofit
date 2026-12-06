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

// The assistant's card fades out when its suggestion is taken, but it used to keep its height, so the accepted line
// was followed by an empty block the size of the card (about 90 px on desktop, 150 px on a phone).
for (const viewport of [
	{ width: 1280, height: 800 },
	{ width: 390, height: 844 },
]) {
	test.describe(`Write scene at ${viewport.width} px`, () => {
		test.use({ reducedMotion: "reduce", viewport });

		test("leaves no empty block after the accepted line", async ({ page }) => {
			await page.goto("/");
			// The landing page starts the app on a first interaction or after a delay, and the scene's page and comment
			// only render once it runs. Measure the app's layout, not the static page before it.
			await expect(page.locator("html.js-live")).toHaveCount(1, { timeout: 15_000 });

			// The scene mounts once it is near the viewport, and the app may still replace the page's markup after it
			// starts. Each check finds the scene afresh, scrolls to it, then measures.
			const gap = () =>
				page.evaluate(() => {
					const section = document.querySelector("#write");
					section?.scrollIntoView({ block: "start" });
					const [lines, research] = [section?.querySelector("ul"), section?.querySelector("ul.list-disc")];
					const comment = lines?.nextElementSibling;
					const chip = comment?.lastElementChild;
					if (!lines || !research || !chip) return Number.NaN;
					const above = Math.max(lines.getBoundingClientRect().bottom, chip.getBoundingClientRect().bottom);
					return Math.round(research.getBoundingClientRect().top - above);
				});

			await expect.poll(gap, { timeout: 10_000 }).toBeLessThan(30);
		});
	});
}
