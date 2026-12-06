import { fillLoginForm, loginViaUi, logoutViaUi, registerViaUi } from "../fixtures/auth";
import { verifyE2EUserEmail } from "../fixtures/db";
import { expect, test } from "../fixtures/test";

test("registers, signs in once the email is verified, and signs in again after signing out", async ({
	page,
	account,
}) => {
	await registerViaUi(page, account);

	// Until the address is verified, signing in is refused and the login page sends a fresh link.
	await fillLoginForm(page, account);
	await expect(page.getByText("Email not verified", { exact: true })).toBeVisible();
	await expect(page).toHaveURL(/\/auth\/login/);

	await verifyE2EUserEmail(account);
	let documentRequests = 0;
	page.on("request", (request) => {
		if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documentRequests++;
	});

	// The page asked for opens after signing in, without loading the app again.
	await loginViaUi(page, account, "/dashboard?from=signup#documents");
	await expect(page.getByRole("heading", { name: "Documents", level: 1 })).toBeVisible();
	await expect(page).toHaveURL(/\/dashboard\?from=signup#documents$/);
	expect(documentRequests).toBe(1);

	await logoutViaUi(page, account);
	await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();

	const beforeLogin = documentRequests;
	await loginViaUi(page, account, "/dashboard?from=login#documents");
	await expect(page.getByRole("heading", { name: "Documents", level: 1 })).toBeVisible();
	await expect(page).toHaveURL(/\/dashboard\?from=login#documents$/);
	expect(documentRequests).toBe(beforeLogin + 1);
});
