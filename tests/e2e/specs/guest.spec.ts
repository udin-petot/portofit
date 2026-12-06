import { emailVerificationUrl, loginViaUi, registerViaUi } from "../fixtures/auth";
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

	// Sign-up starts no session, so the guest's work waits. The emailed link is opened on another device, then signing
	// in from this guest session moves the resume to the account.
	await registerViaUi(page, account);
	await verifyE2EUserEmail(account);
	await loginViaUi(page, account);
	await expect(page.getByText(resumeName)).toBeVisible();
	await expect(page.getByText("You're using a guest account")).toBeHidden();
});

// The emailed link usually opens in the same browser, still in the guest session. Verifying signs nobody in, so it must
// neither be refused there nor touch the guest's work; signing in afterwards moves the resume to the account.
test("keeps a guest's resume when the verification link opens in the same browser", async ({
	page,
	account,
	baseURL,
}, testInfo) => {
	await page.goto("/auth/login");
	await page.getByRole("button", { name: "Continue as a guest", exact: true }).click();
	await page.waitForURL(/\/dashboard/);
	const resumeName = await createSampleResumeFromDashboard(page, testInfo);

	await registerViaUi(page, account);
	await page.goto(emailVerificationUrl(account, String(baseURL)));
	await page.waitForURL(/\/auth\/login/);

	// Still the guest, with the resume where it was: verifying did not sign in to the new account.
	await page.goto("/dashboard");
	await expect(page.getByText("You're using a guest account")).toBeVisible();
	await expect(page.getByText(resumeName)).toBeVisible();

	// The address is verified, so signing in works, and the guest's resume moves to the account.
	await loginViaUi(page, account);
	await expect(page.getByText(resumeName)).toBeVisible();
	await expect(page.getByText("You're using a guest account")).toBeHidden();
});
