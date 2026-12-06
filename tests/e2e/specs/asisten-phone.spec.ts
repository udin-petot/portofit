import type { Page } from "@playwright/test";
import { startAiStub } from "../fixtures/ai-stub";
import { expect, test } from "../fixtures/test";

// D-14: on a 390 px phone the AI Assistant left the messages 314 px of an 844 px screen and the page itself scrolled,
// under Prepare's title, its tabs and three chips that wrapped onto their own rows. On phones the chat now takes the
// screen: a close, history, the title and a new conversation in one bar, a greeting in the middle of a new chat,
// starters in one row above the box, and the context, the full privacy line and the quota in a Context sheet; one short
// privacy line stays until the first message.

let stub: Awaited<ReturnType<typeof startAiStub>> | undefined;
test.afterAll(async () => {
	await stub?.close();
});

const composerOf = (page: Page) => page.getByLabel("Message the AI assistant");
const fullPrivacy = /^When you press send/;
const shortPrivacy = /^Your message and the context you switched on go to/;
const overflowOf = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

/** A server with its own AI shows the composer at once; otherwise the stub is connected, which needs a loopback URL. */
async function openAssistant(page: Page) {
	await page.goto("/dashboard/career/asisten");
	const chat = page.getByRole("region", { name: "AI Assistant" });
	const ready = await composerOf(page)
		.waitFor({ timeout: 15_000 })
		.then(() => true)
		.catch(() => false);
	if (ready) return;
	test.skip(
		process.env.FLAG_ALLOW_UNSAFE_AI_BASE_URL !== "true",
		"Needs server AI or FLAG_ALLOW_UNSAFE_AI_BASE_URL=true",
	);
	stub ??= await startAiStub();
	await chat.getByRole("button", { name: "Other · OpenAI-compatible" }).click();
	await chat.getByLabel("Base URL").fill(stub.baseURL);
	await chat.getByLabel("API key").fill("stub-key");
	await chat.getByLabel("Model").fill("stub");
	await chat.getByRole("button", { name: "Connect" }).click();
	await expect(composerOf(page)).toBeVisible({ timeout: 20_000 });
}

test.describe("AI Assistant on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	// The chat hides Prepare's title and tabs, so its own bar has to lead out: the tab bar's Prepare, already marked
	// current, did not read as a way back, and the bar had no close.
	test("closes back to Prepare", async ({ authPage: page }) => {
		await page.goto("/dashboard/career/asisten");
		await page.getByRole("region", { name: "AI Assistant" }).getByRole("link", { name: "Close", exact: true }).click();
		await page.waitForURL(/\/dashboard\/career$/);
		await expect(page.getByRole("navigation", { name: "Prepare" })).toBeVisible();
	});

	test("gives the chat the screen", async ({ authPage: page }) => {
		await openAssistant(page);

		// Prepare's title and tabs step aside for one bar: a close, history, the page's name, a new conversation.
		await expect(page.getByRole("navigation", { name: "Prepare" })).toBeHidden();
		const title = await page.getByRole("heading", { level: 1, name: "AI Assistant" }).boundingBox();
		const history = await page.getByRole("button", { name: "Conversations" }).boundingBox();
		const fresh = await page.getByRole("link", { name: "New conversation" }).boundingBox();
		expect(history && title && history.x < title.x).toBe(true);
		expect(fresh && title && fresh.x > title.x).toBe(true);

		// The page fits the screen above the tab bar; only the messages scroll.
		expect(await overflowOf(page)).toBeLessThanOrEqual(0);

		// A new chat greets in the middle of the empty space; the starters sit in one row right above the box.
		const greeting = await page.getByRole("heading", { name: "What are you working on?" }).boundingBox();
		const starters = page.getByRole("button", { name: /^(Match opportunities|Turn an accomplishment|Pick interview)/ });
		await expect(starters).toHaveCount(3);
		const starterBoxes = await Promise.all((await starters.all()).map((starter) => starter.boundingBox()));
		expect(new Set(starterBoxes.map((box) => Math.round(box?.y ?? -1))).size).toBe(1);
		const box = await composerOf(page).boundingBox();
		expect((box?.y ?? 0) - ((starterBoxes[0]?.y ?? 0) + (starterBoxes[0]?.height ?? 0))).toBeLessThan(48);
		const middle = (48 + (starterBoxes[0]?.y ?? 0)) / 2;
		expect(Math.abs((greeting?.y ?? 0) + (greeting?.height ?? 0) / 2 - middle)).toBeLessThan(60);

		const send = await page.getByRole("button", { name: "Send" }).boundingBox();
		expect(send?.width).toBeGreaterThanOrEqual(44);
		expect(send?.height).toBeGreaterThanOrEqual(44);

		// One short privacy line before anything is sent; the context, the full line and the quota are in the sheet.
		await expect(page.getByText(shortPrivacy)).toBeVisible();
		await expect(page.getByText(fullPrivacy)).toBeHidden();
		await expect(page.getByRole("button", { name: /^Applications$/ })).toBeHidden();
		await page.getByRole("button", { name: /^Context/ }).click();
		const sheet = page.getByRole("dialog", { name: "Context" });
		await expect(sheet.getByRole("button", { name: /^Applications$/ })).toBeVisible();
		await expect(sheet.getByRole("button", { name: /^Web research$/ })).toBeVisible();
		await expect(sheet.getByText(fullPrivacy)).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(sheet).toBeHidden();

		const composer = composerOf(page);
		await composer.fill("Which opportunities best match my priorities?");
		await composer.press("Enter");
		const log = page.getByRole("log", { name: "Conversation" });
		await expect(log).toBeVisible({ timeout: 20_000 });

		// Once the conversation has started nothing sits under the box, and the messages get most of the screen.
		await expect(page.getByText(shortPrivacy)).toBeHidden();
		expect((await log.boundingBox())?.height).toBeGreaterThanOrEqual(600);
		expect(await overflowOf(page)).toBeLessThanOrEqual(0);
	});
});

test.describe("AI Assistant on a desktop", () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	test("keeps Prepare's header, the tabs, the chips and the full privacy line", async ({ authPage: page }) => {
		await openAssistant(page);

		await expect(page.getByRole("heading", { level: 1, name: "AI Assistant" })).toBeVisible();
		await expect(page.getByRole("navigation", { name: "Prepare" })).toBeVisible();
		await expect(page.getByRole("heading", { name: "What are you working on?" })).toBeVisible();
		await expect(page.getByRole("button", { name: /^Applications$/ })).toBeVisible();
		await expect(page.getByText(fullPrivacy)).toBeVisible();
		await expect(page.getByRole("button", { name: /^Context/ })).toHaveCount(0);
	});
});
