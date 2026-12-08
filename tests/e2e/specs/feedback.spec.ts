import { createAuthenticatedContext } from "../fixtures/auth";
import { makeE2EUserAdmin } from "../fixtures/db";
import { expect, test } from "../fixtures/test";

test("a user rates a download and sends a note from Help; the admin reads both and marks them read", async ({
	browser,
	request,
	account,
}, testInfo) => {
	test.setTimeout(180_000);
	const baseURL = String(testInfo.project.use.baseURL ?? "http://localhost:3000");
	const context = await createAuthenticatedContext(browser, request, account, baseURL, { askForRating: true });
	const page = await context.newPage();

	try {
		const created = await page.request.post("/api/openapi/resumes", {
			data: { name: `Feedback ${testInfo.testId}`, tags: [] },
		});
		expect(created.ok()).toBe(true);
		const id = (await created.json()) as string;
		const fetched = await page.request.get(`/api/openapi/resumes/${id}`);
		const { data } = await fetched.json();
		data.basics.name = "Rina Ayu";
		expect((await page.request.put(`/api/openapi/resumes/${id}`, { data: { data } })).ok()).toBe(true);

		// 1. The first download asks for stars; Send stays off until one is picked.
		await page.goto(`/builder/${id}`);
		const downloaded = page.waitForEvent("download");
		await page.getByRole("button", { name: "Download PDF", exact: true }).click();
		expect(await (await downloaded).failure()).toBeNull();

		const dialog = page.getByRole("dialog", { name: "Your resume is saved" });
		await expect(dialog).toBeVisible();
		await expect(dialog.getByRole("button", { name: "Send" })).toBeDisabled();
		await dialog.getByRole("radio", { name: "4 of 5" }).check({ force: true });
		await expect(dialog.getByText("4 of 5 · Helpful")).toBeVisible();
		await dialog.getByRole("textbox").fill("More templates for fresh graduates.");
		await dialog.getByRole("button", { name: "Send" }).click();
		await expect(page.getByText("Thanks, your feedback is in.")).toBeVisible();
		await expect(dialog).toBeHidden();

		// Rated once: the next download does not ask again.
		const again = page.waitForEvent("download");
		await page.getByRole("button", { name: "Download PDF", exact: true }).click();
		expect(await (await again).failure()).toBeNull();
		await page.waitForTimeout(2_000);
		await expect(page.getByRole("dialog", { name: "Your resume is saved" })).toHaveCount(0);

		// 2. A problem report from the Help panel on the dashboard.
		await page.goto("/dashboard");
		await page.getByRole("button", { name: "Help" }).click();
		await page.getByRole("button", { name: "Send feedback" }).click();
		const panel = page.locator("#support-panel");
		await expect(panel.getByRole("heading", { name: "Send feedback" })).toBeVisible();
		await panel.getByText("Something's wrong").click();
		await panel.getByRole("textbox", { name: "Your feedback" }).fill("The download button hides behind Help.");
		await panel.getByRole("button", { name: "Send" }).click();
		await expect(page.getByText("Thanks, your feedback is in.")).toBeVisible();
		await expect(panel.getByRole("heading", { name: "Help" })).toBeVisible();

		// 3. The admin reads both, with the sender, and marks one read.
		await makeE2EUserAdmin(account);
		await page.goto("/admin");
		await page
			.getByRole("button", { name: /^Masukan/ })
			.first()
			.click();
		await expect(page.getByRole("heading", { level: 1, name: "Masukan" })).toBeVisible();
		const list = page.getByRole("list", { name: "Daftar masukan" });
		await expect(list.getByText("More templates for fresh graduates.")).toBeVisible();
		await expect(list.getByText("The download button hides behind Help.")).toBeVisible();
		await expect(list.getByRole("img", { name: "4 dari 5 bintang" })).toBeVisible();
		await expect(list.getByText("Ada masalah")).toBeVisible();
		await expect(list.getByText(account.email).first()).toBeVisible();

		await list.getByRole("button", { name: "Tandai dibaca" }).first().click();
		await expect(list.getByText("Dibaca", { exact: true })).toHaveCount(1);
		await expect(list.getByRole("button", { name: "Tandai dibaca" })).toHaveCount(1);
	} finally {
		await context.close();
	}
});
