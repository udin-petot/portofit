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
		// Under the site header, like the gallery: the preview used to have no way back to the homepage.
		await expect(page.getByRole("link", { name: "PortoFit - Go to homepage" })).toBeVisible();
	});

	// Klasik's sample used to spill "Inggris / Menengah" onto a second page; the sample now fits one page everywhere.
	test("shows the sample on a single page", async ({ page }) => {
		await page.goto("/templates/klasik");

		await expect(page.getByRole("img", { name: /^Klasik template, page \d$/ })).toHaveCount(1);
	});
});

// The gallery and the preview pad their sides with --gutter, which only the landing page used to define, so their
// logo, links and button sat against the screen edge.
for (const viewport of [
	{ width: 390, height: 844 },
	{ width: 1280, height: 800 },
]) {
	test.describe(`template pages at ${viewport.width} px`, () => {
		test.use({ viewport });

		test("keep their content off the screen edge", async ({ page }) => {
			const leftOf = async (name: string) => (await page.getByRole("link", { name, exact: true }).boundingBox())?.x;

			// The gallery sits under the site header, which keeps its own padding; its content follows --gutter.
			await page.goto("/templates");
			const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
			expect(heading?.x).toBeGreaterThanOrEqual(16);

			await page.goto("/templates/formal");
			expect(await leftOf("All templates")).toBeGreaterThanOrEqual(16);
			const button = await page.getByRole("link", { name: "Use this template", exact: true }).boundingBox();
			expect(viewport.width - ((button?.x ?? 0) + (button?.width ?? 0))).toBeGreaterThanOrEqual(16);
		});
	});
}

// The gallery: two cards to a row on a phone, the editor's layout chips, and each card only its name and layout.
test.describe("template gallery on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("shows two cards to a row and filters by layout", async ({ page, request }) => {
		const html = await (await request.get("/templates")).text();
		expect(html).toContain('addEventListener("load",load');

		await page.goto("/templates");
		const cards = page.getByRole("list", { name: "Templates" }).getByRole("listitem");
		await expect(cards).toHaveCount(22);

		const [first, second] = await Promise.all([cards.nth(0).boundingBox(), cards.nth(1).boundingBox()]);
		expect(second?.y).toBe(first?.y);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

		// The chips need the app, which the gallery starts on load (checked in the markup above). Until React has rendered
		// the page a tap still does nothing, so tap until it takes.
		await expect(async () => {
			await page.getByRole("radio", { name: "Two columns" }).tap();
			await expect(cards).toHaveCount(7, { timeout: 1_000 });
		}).toPass({ timeout: 15_000 });
		await expect(page.getByText("7 of 22 shown")).toBeVisible();
	});
});

// A-07: the template pages sit outside the marketing layout, so they carry the skip link themselves.
test("template pages start with a skip link", async ({ page }) => {
	for (const path of ["/templates", "/templates/formal"]) {
		await page.goto(path);
		// The preview is rendered by the app, not prerendered: wait for it before the first Tab.
		await expect(page.getByRole("main")).toBeVisible();
		await page.keyboard.press("Tab");
		await expect(page.locator(":focus")).toHaveText("Skip to main content");
		await expect(page.locator(":focus")).toHaveAttribute("href", "#main-content");
	}
});
