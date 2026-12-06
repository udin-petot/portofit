import { loginViaUi, registerViaUi } from "../fixtures/auth";
import { verifyE2EUserEmail } from "../fixtures/db";
import { createSampleResumeFromDashboard } from "../fixtures/resume";
import { expect, test } from "../fixtures/test";

test.skip(process.env.FLAG_ENABLE_GUEST_LOGIN !== "true", "Needs FLAG_ENABLE_GUEST_LOGIN=true");

test("keeps a guest's resume once the new account signs in", async ({ page, account }, testInfo) => {
	await page.goto("/auth/login");
	await page.getByRole("button", { name: "Continue as a guest", exact: true }).click();
	await page.waitForURL(/\/dashboard/);
	await expect(page.getByText("You're using a guest account")).toBeVisible();

	const resumeName = await createSampleResumeFromDashboard(page, testInfo);

	// Sign-up starts no session, so the guest's work waits. The emailed link is opened elsewhere (verifying inside
	// the guest session is refused), then signing in from this guest session moves the resume to the account.
	await registerViaUi(page, account);
	await verifyE2EUserEmail(account);
	await loginViaUi(page, account);
	await expect(page.getByText(resumeName)).toBeVisible();
	await expect(page.getByText("You're using a guest account")).toBeHidden();
});
