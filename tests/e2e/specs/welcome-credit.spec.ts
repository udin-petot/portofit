import { emailVerificationUrl, loginViaUi, registerViaUi } from "../fixtures/auth";
import { expect, test } from "../fixtures/test";

// UX-06: a new account gets one free application credit once its email is verified, so a newcomer can try a paid
// action before paying. Opening the emailed link again must not pay out a second time.
test("a new account gets one free application credit after verifying its email", async ({ page, account, baseURL }) => {
	await registerViaUi(page, account);
	for (let opened = 0; opened < 2; opened++) {
		await page.goto(emailVerificationUrl(account, String(baseURL)));
		await page.waitForURL(/\/auth\/login/);
	}

	await loginViaUi(page, account);
	await page.goto("/dashboard/akun");

	const history = page.getByText("Free credit for new accounts", { exact: true });
	await expect(history).toHaveCount(1);
	await expect(page.getByText("+1 application credit", { exact: true })).toBeVisible();
	await expect(page.getByText("1 left", { exact: true })).toBeVisible();
});
