import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/test";

// The office-days control holds two word labels and five digits. Pinning the digits to 28 px did not hold on a
// touch screen: the segment's own 44 px minimum won, the row grew to 395 px in a 325 px box, the 5 fell off the
// card and the whole page scrolled sideways. Every segment and its label must stay inside the control.

type Layout = { pageOverflow: number; spill: string[] };

const layoutOf = (page: Page, label: string) =>
	page.getByRole("radiogroup", { name: label }).evaluate((group): Layout => {
		const box = group.getBoundingClientRect();
		const spill: string[] = [];
		for (const item of group.querySelectorAll<HTMLElement>('[role="radio"]')) {
			const own = item.getBoundingClientRect();
			const range = document.createRange();
			range.selectNodeContents(item);
			const text = range.getBoundingClientRect();
			const name = item.textContent?.trim() ?? "";
			if (own.left < box.left - 0.5 || own.right > box.right + 0.5) spill.push(`${name}: segment outside the control`);
			if (text.left < own.left - 0.5 || text.right > own.right + 0.5) spill.push(`${name}: label outside its segment`);
		}
		// A mobile browser widens innerWidth to fit the overflow, so compare against the fixed client width.
		const content = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
		return { pageOverflow: content - document.documentElement.clientWidth, spill };
	});

const cases = [
	{ locale: "id-ID", label: "Hari di kantor per minggu, maksimal" },
	{ locale: "en-US", label: "Office days a week, at most" },
];

test.describe("office days on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	for (const { locale, label } of cases)
		test(`every segment fits (${locale})`, async ({ authPage: page }) => {
			await page.goto(`/dashboard/career/knowledge/preferences?locale=${locale}`);
			expect(await layoutOf(page, label)).toEqual({ pageOverflow: 0, spill: [] });
		});
});

test.describe("office days on a desktop", () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	for (const { locale, label } of cases)
		test(`every segment fits (${locale})`, async ({ authPage: page }) => {
			await page.goto(`/dashboard/career/knowledge/preferences?locale=${locale}`);
			expect(await layoutOf(page, label)).toEqual({ pageOverflow: 0, spill: [] });
		});
});
