import type { E2EAccount } from "./data";
import type { APIRequestContext, Browser, BrowserContext, Page } from "@playwright/test";
import { verifyE2EUserEmail } from "./db";

async function assertAuthResponse(response: Awaited<ReturnType<APIRequestContext["post"]>>) {
	if (response.ok()) return;

	throw new Error(`Authentication request failed with ${response.status()}: ${await response.text()}`);
}

export async function registerViaUi(page: Page, account: E2EAccount, callbackURL?: string) {
	await page.goto(`/auth/register${callbackURL ? `?callbackURL=${encodeURIComponent(callbackURL)}` : ""}`);
	await page.getByRole("textbox", { name: "Name", exact: true }).fill(account.name);
	await page.getByLabel("Username").fill(account.username);
	await page.getByLabel("Email Address", { exact: true }).fill(account.email);
	await page.getByLabel("Password", { exact: true }).fill(account.password);
	await page.getByRole("button", { name: "Sign up" }).click();
	await page.getByRole("button", { name: "Continue" }).click();
	await page.waitForURL(/\/dashboard/);
}

export async function loginViaUi(page: Page, account: E2EAccount, path = "/auth/login") {
	await page.goto(path);
	await page.getByLabel("Email Address", { exact: true }).fill(account.email);
	await page.getByLabel("Password", { exact: true }).fill(account.password);
	await page.getByRole("button", { name: "Sign in" }).click();
	await page.waitForURL(/\/dashboard/);
}

export async function logoutViaUi(page: Page, account: E2EAccount) {
	// The avatar row at the foot of the sidebar opens the account menu.
	await page
		.getByRole("complementary")
		.getByRole("button", { name: new RegExp(account.name) })
		.click();
	await page.getByRole("menuitem", { name: "Sign out" }).click();
	await page.waitForURL(/\/auth\/login/);
}

async function registerViaApi(request: APIRequestContext, account: E2EAccount, baseURL: string) {
	const response = await request.post("/api/auth/sign-up/email", {
		headers: {
			origin: baseURL,
			referer: `${baseURL}/auth/register`,
		},
		data: {
			name: account.name,
			email: account.email,
			password: account.password,
			username: account.username,
			displayUsername: account.username,
			callbackURL: "/dashboard",
		},
	});

	await assertAuthResponse(response);

	// Sign-up starts no session until the address is verified, so verify it and sign in.
	await verifyE2EUserEmail(account);
	const signIn = await request.post("/api/auth/sign-in/email", {
		headers: {
			origin: baseURL,
			referer: `${baseURL}/auth/login`,
		},
		data: { email: account.email, password: account.password, callbackURL: "/dashboard" },
	});

	await assertAuthResponse(signIn);
}

/** The specs read the English source copy; PortoFit serves Indonesian unless the locale cookie asks otherwise. */
export async function setEnglishLocale(context: BrowserContext, baseURL: string) {
	await context.addCookies([{ name: "locale", value: "en-US", url: baseURL }]);
}

/** A signed-out visitor in a context of its own, reading the same English copy. Close it with `page.context()`. */
export async function newVisitorPage(browser: Browser, baseURL: string) {
	const context = await browser.newContext({ baseURL });
	await setEnglishLocale(context, baseURL);

	return context.newPage();
}

export async function createAuthenticatedContext(
	browser: Browser,
	request: APIRequestContext,
	account: E2EAccount,
	baseURL: string,
): Promise<BrowserContext> {
	await registerViaApi(request, account, baseURL);

	const context = await browser.newContext({
		baseURL,
		storageState: await request.storageState(),
	});
	await setEnglishLocale(context, baseURL);

	return context;
}
