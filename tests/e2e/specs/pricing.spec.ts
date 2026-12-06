import { expect, test } from "../fixtures/test";

// The plans come from the server, so the prerendered page only shows them once the app runs. A visitor who reads
// without touching the page must not wait for the interaction-or-eight-seconds loader the landing page uses.
test("shows the plans on the pricing page without any interaction", async ({ page, request }) => {
	// The page served starts the app on its load event and has no eight-second timer, so the plans cannot be waiting
	// on it. Checking that in the markup leaves the wait below free of a tight budget: two seconds failed under load.
	const html = await (await request.get("/harga")).text();
	expect(html).toContain('addEventListener("load",load');
	expect(html).not.toContain("setTimeout(load");

	await page.goto("/harga");

	// Karier Lengkap, seeded by the billing migrations; no other plan has this price or compare-at price.
	await expect(page.getByText(/Rp\s?35\.000/)).toBeVisible({ timeout: 15_000 });
});
