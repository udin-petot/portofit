import { expect, test } from "../fixtures/test";

// The settings sidebar ended with "PortoFit 6.0.3 · MIT": a build number means nothing to a job seeker. The licence
// and the credit to Reactive Resume stay on the public licence page and in the footer.
test("the settings sidebar shows no build number", async ({ authPage: page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/dashboard/settings/account");

	const nav = page.getByRole("navigation", { name: "Settings" });
	await expect(nav.getByRole("link", { name: "Profile and security" })).toBeVisible();
	await expect(nav).not.toContainText(/PortoFit \d|· MIT/);
});
