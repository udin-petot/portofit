import { expect, test } from "../fixtures/test";

// UX-06: people were asked to pay before they had seen what a credit makes. Buy credits now shows one example set
// of application files, labelled as an example.
test("buy credits shows an example result before anyone pays", async ({ authPage: page }) => {
	await page.goto("/dashboard/beli-kredit?locale=id-ID");

	const example = page.getByRole("region", { name: "Contoh hasil satu kredit lamaran" });
	await expect(example).toBeVisible();
	await expect(example.getByText("Bukan data kamu.")).toBeVisible();
	for (const name of ["Resume disesuaikan", "Surat lamaran", "Skor kecocokan"])
		await expect(example.getByRole("heading", { name })).toBeVisible();
});
