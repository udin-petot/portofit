import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/test";

async function scheduleInterview(page: Page, company: string, days: number, kind: string) {
	const created = await page.request.post("/api/openapi/applications", {
		data: { company, role: "Operations lead", status: "interview" },
	});
	await expect(created).toBeOK();
	const applicationId = (await created.json()) as string;
	const interview = await page.request.post(`/api/openapi/applications/${applicationId}/interviews`, {
		data: { at: new Date(Date.now() + days * 86_400_000).toISOString(), kind, timezone: "Asia/Jakarta" },
	});
	await expect(interview).toBeOK();
	return applicationId;
}

// Prepare → Overview used to repeat its own tabs as three shortcut cards and showed only the soonest interview. It now
// lists every interview still to come, and each row opens that application's Prepare tab.
test("the Prepare overview lists every interview still to come", async ({ authPage: page }) => {
	await scheduleInterview(page, "Northwind Analytics", 8, "onsite");
	const soonest = await scheduleInterview(page, "Sinar Data", 1, "screening");

	await page.goto("/dashboard/career");
	const rows = page.getByRole("list", { name: "Coming up" }).getByRole("link");
	await expect(rows).toHaveCount(2);
	await expect(rows.first()).toContainText("Sinar Data");
	await expect(rows.nth(1)).toContainText("Northwind Analytics");
	await expect(page.getByRole("list", { name: "Prepare" })).toHaveCount(0);

	await rows.first().click();
	await expect(page).toHaveURL(new RegExp(`/dashboard/applications/${soonest}/prepare`));
});
