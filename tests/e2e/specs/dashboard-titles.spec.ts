import { expect, test } from "../fixtures/test";

// Every dashboard page used to keep the homepage's title, so tabs and history all read the same and a screen reader
// announced no page change. Each page now names itself in the tab.
test("dashboard pages name themselves in the browser tab", async ({ authPage: page }) => {
	const pages = [
		["/dashboard", "Documents — PortoFit"],
		["/dashboard/applications", "Applications — PortoFit"],
		["/dashboard/career", "Prepare — PortoFit"],
		["/dashboard/career/bank", "Question bank — PortoFit"],
		["/dashboard/beli-kredit", "Buy credits — PortoFit"],
		["/dashboard/transaksi", "Transactions — PortoFit"],
		["/dashboard/settings/profile", "Settings — PortoFit"],
	] as const;

	for (const [path, title] of pages) {
		await page.goto(path);
		await expect(page, path).toHaveTitle(title);
	}
});
