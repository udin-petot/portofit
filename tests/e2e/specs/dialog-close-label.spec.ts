import { expect, test } from "../fixtures/test";

// Dialogs that never passed closeLabel named their close button "Close" on an Indonesian screen, so a screen reader
// read English in the middle of Indonesian. The app now gives the shared components their words, translated.
test("a dialog's close button speaks the reader's language", async ({ authPage: page }) => {
	await page.goto("/dashboard/applications?locale=id-ID");
	await page.getByRole("button", { name: "Tambah lamaran" }).first().click();

	const dialog = page.getByRole("dialog", { name: "Tambah lamaran" });
	await expect(dialog.getByRole("button", { name: "Tutup", exact: true })).toBeVisible();
	await expect(dialog.getByRole("button", { name: "Close", exact: true })).toHaveCount(0);
});
