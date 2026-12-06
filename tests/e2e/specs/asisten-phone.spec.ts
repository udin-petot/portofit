import type { Page } from "@playwright/test";
import { startAiStub } from "../fixtures/ai-stub";
import { expect, test } from "../fixtures/test";

// D-14: on a 390 px phone the AI Assistant left the messages 314 px of an 844 px screen and the page itself scrolled,
// under Prepare's title, its tabs and three chips that wrapped onto their own rows. On phones the chat now takes the
// screen: a thin bar with back, history and new conversation, one row of chips under the box, and a 44 px Send.

let stub: Awaited<ReturnType<typeof startAiStub>> | undefined;
test.afterAll(async () => {
	await stub?.close();
});

const composerOf = (page: Page) => page.getByLabel("Message the AI assistant");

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

	test("gives the chat the screen", async ({ authPage: page }) => {
		await openAssistant(page);

		// Prepare's title, subtitle and tabs step aside; the bar names the page and leads back.
		await expect(page.getByRole("navigation", { name: "Prepare" })).toBeHidden();
		await expect(page.getByRole("heading", { level: 1, name: "AI Assistant" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Back to Prepare" })).toHaveAttribute("href", "/dashboard/career");
		await expect(page.getByRole("button", { name: "Conversations" })).toBeVisible();
		await expect(page.getByRole("link", { name: "New conversation" })).toBeVisible();

		// The page fits the screen above the tab bar; only the messages scroll.
		const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
		expect(overflow).toBeLessThanOrEqual(0);

		const send = await page.getByRole("button", { name: "Send" }).boundingBox();
		expect(send?.width).toBeGreaterThanOrEqual(44);
		expect(send?.height).toBeGreaterThanOrEqual(44);

		// One row of chips under the box, scrolled sideways when they don't fit.
		const tops = await Promise.all(
			[/^Applications$/, /^Knowledge/, /^Web research$/].map(async (name) =>
				Math.round((await page.getByRole("button", { name }).boundingBox())?.y ?? -1),
			),
		);
		expect(new Set(tops).size).toBe(1);

		// Before anything is sent the privacy line is there in full.
		await expect(page.getByText(/^When you press send/)).toBeVisible();

		const composer = composerOf(page);
		await composer.fill("Which opportunities best match my priorities?");
		await composer.press("Enter");
		const log = page.getByRole("log", { name: "Conversation" });
		await expect(log).toBeVisible({ timeout: 20_000 });

		// The messages get most of the screen.
		expect((await log.boundingBox())?.height).toBeGreaterThanOrEqual(540);

		// Once the conversation has started the line folds behind the lock, which opens it again.
		await expect(page.getByText(/^When you press send/)).toBeHidden();
		const lock = page.getByRole("button", { name: "What gets sent" });
		await expect(lock).toHaveAttribute("aria-expanded", "false");
		await lock.click();
		await expect(page.getByText(/^When you press send/)).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(
			0,
		);
	});
});

test.describe("AI Assistant on a desktop", () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	test("keeps Prepare's header, the tabs and the full privacy line", async ({ authPage: page }) => {
		await openAssistant(page);

		await expect(page.getByRole("heading", { level: 1, name: "AI Assistant" })).toBeVisible();
		await expect(page.getByRole("navigation", { name: "Prepare" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Back to Prepare" })).toHaveCount(0);
		await expect(page.getByText(/^When you press send/)).toBeVisible();
		await expect(page.getByRole("button", { name: "What gets sent" })).toHaveCount(0);
	});
});
