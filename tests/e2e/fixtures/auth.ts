import type { E2EAccount } from "./data";
import type { APIRequestContext, Browser, BrowserContext, Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { expect } from "@playwright/test";
import { verifyE2EUserEmail } from "./db";

async function assertAuthResponse(response: Awaited<ReturnType<APIRequestContext["post"]>>) {
	if (response.ok()) return;

	throw new Error(`Authentication request failed with ${response.status()}: ${await response.text()}`);
}

/**
 * Fills in the sign-up form. The server derives the username from the email, and the account starts no session: it
 * waits on "Check your email" until the address is verified (`verifyE2EUserEmail`), then signs in.
 */
export async function registerViaUi(page: Page, account: E2EAccount) {
	await page.goto("/auth/register");
	await page.getByRole("textbox", { name: "Name", exact: true }).fill(account.name);
	await page.getByLabel("Email Address", { exact: true }).fill(account.email);
	await page.getByLabel("Password", { exact: true }).fill(account.password);
	await page.getByRole("checkbox", { name: "Agree to the Terms of Service and Privacy Policy" }).check();
	await page.getByRole("button", { name: "Sign up", exact: true }).click();
	await expect(page.getByText("Check your email", { exact: true })).toBeVisible();
	await expect(page.getByText(account.email, { exact: true })).toBeVisible();
}

/**
 * The link the verification email carries, signed as Better Auth signs it: an HS256 JWT of the address with the
 * server's AUTH_SECRET, which the test run shares with the server it starts.
 */
export function emailVerificationUrl(account: E2EAccount, baseURL: string, callbackURL = "/auth/login") {
	const secret = process.env.AUTH_SECRET;
	if (!secret) throw new Error("AUTH_SECRET is needed to sign an email verification link.");
	const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
	const now = Math.floor(Date.now() / 1000);
	const unsigned = `${encode({ alg: "HS256" })}.${encode({ email: account.email.toLowerCase(), iat: now, exp: now + 3600 })}`;
	const signature = createHmac("sha256", secret).update(unsigned).digest("base64url");
	return `${baseURL}/api/auth/verify-email?token=${unsigned}.${signature}&callbackURL=${encodeURIComponent(callbackURL)}`;
}

export async function fillLoginForm(page: Page, account: E2EAccount, path = "/auth/login") {
	await page.goto(path);
	await page.getByLabel("Email or username", { exact: true }).fill(account.email);
	await page.getByLabel("Password", { exact: true }).fill(account.password);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function loginViaUi(page: Page, account: E2EAccount, path = "/auth/login") {
	await fillLoginForm(page, account, path);
	await page.waitForURL(/\/dashboard/);
}

export async function logoutViaUi(page: Page, account: E2EAccount) {
	// The avatar row at the foot of the sidebar opens the account menu.
	await page
		.getByRole("complementary")
		.getByRole("button", { name: new RegExp(account.name) })
		.click();
	await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
	await page
		.getByRole("alertdialog", { name: "Log out of this account?" })
		.getByRole("button", { name: "Confirm", exact: true })
		.click();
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

type AuthenticatedContextOptions = {
	/**
	 * The builder asks once for a star rating after the first download. Specs that download more than once would
	 * meet that dialog over their next click, so it starts snoozed ("Not now") unless a spec is about the rating.
	 */
	askForRating?: boolean;
};

export async function createAuthenticatedContext(
	browser: Browser,
	request: APIRequestContext,
	account: E2EAccount,
	baseURL: string,
	{ askForRating = false }: AuthenticatedContextOptions = {},
): Promise<BrowserContext> {
	await registerViaApi(request, account, baseURL);

	const context = await browser.newContext({
		baseURL,
		storageState: await request.storageState(),
	});
	await setEnglishLocale(context, baseURL);
	if (!askForRating) {
		await context.addInitScript(() => {
			window.localStorage.setItem("portofit:feedback-download-snoozed-at", String(Date.now()));
		});
	}

	return context;
}
