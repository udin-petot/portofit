import type { Page } from "@playwright/test";
import { startAiStub } from "../fixtures/ai-stub";
import { expect, test } from "../fixtures/test";

let stub: Awaited<ReturnType<typeof startAiStub>>;
test.beforeAll(async () => {
	stub = await startAiStub();
});
test.afterAll(async () => {
	await stub?.close();
});

async function createApplication(page: Page) {
	const response = await page.request.post("/api/openapi/applications", {
		data: { company: "Harbor Freight Labs", role: "Operations lead", status: "interview" },
	});
	await expect(response).toBeOK();
	const applicationId = (await response.json()) as string;
	const interview = await page.request.post(`/api/openapi/applications/${applicationId}/interviews`, {
		data: { at: new Date(Date.now() + 2 * 86_400_000).toISOString(), kind: "technical", timezone: "Europe/Berlin" },
	});
	await expect(interview).toBeOK();
	return applicationId;
}

test("knowledge corrections persist and the workspace opens without an AI provider", async ({ authPage: page }) => {
	const applicationId = await createApplication(page);
	const original = "I reduced packing errors by 12 percent.";
	const corrected = "I reduced packing errors by 8 percent.";

	await page.goto("/dashboard/career/knowledge/facts");
	await page.getByLabel("New fact").fill(original);
	await page.getByLabel("New fact").press("Enter");
	await expect(page.getByText(original, { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Correct", exact: true }).click();
	await page.getByLabel("Correct this fact").fill(corrected);
	const saved = page.waitForResponse((response) => response.url().includes("/career/updateFact") && response.ok());
	await page.getByRole("button", { name: "Save correction" }).click();
	await saved;
	await page.reload();
	await expect(page.getByText(corrected, { exact: true })).toBeVisible();

	// Stage Interview opens on Prepare; with no connection it says where to add one instead of failing.
	await page.goto(`/dashboard/applications/${applicationId}`);
	await expect(page.getByRole("tab", { name: /Prepare/, selected: true })).toBeVisible();
	await expect(page.getByRole("link", { name: "Connect an AI provider in Settings" })).toBeVisible();
});

test("a fit check's missing evidence is saved to Knowledge from the table", async ({ authPage: page }) => {
	test.skip(process.env.FLAG_ALLOW_UNSAFE_AI_BASE_URL !== "true", "Needs FLAG_ALLOW_UNSAFE_AI_BASE_URL=true");
	const applicationId = await createApplication(page);
	const provider = await page.request.post("/api/openapi/ai-providers", {
		data: { label: "Stub", provider: "openai-compatible", model: "stub", baseURL: stub.baseURL, apiKey: "stub-key" },
	});
	await expect(provider).toBeOK();
	await expect(await page.request.post(`/api/openapi/ai-providers/${(await provider.json()).id}/test`)).toBeOK();

	await page.goto(`/dashboard/applications/${applicationId}/fit`);
	await page.getByRole("button", { name: "Check fit" }).click();
	await expect(page.getByText("A relevant role, with one question to resolve")).toBeVisible({ timeout: 30_000 });
	await page.getByRole("button", { name: "Add evidence" }).click();
	const evidence = "I onboarded 40 enterprise accounts in 2024.";
	await page.getByLabel("What you did: Enterprise onboarding").fill(evidence);
	await page.getByRole("button", { name: "Save to Knowledge" }).click();
	await expect(page.getByText("Added by you").filter({ visible: true })).toBeVisible();

	await page.goto("/dashboard/career/knowledge/facts");
	await expect(page.getByText(evidence, { exact: true })).toBeVisible();
});

test("old career links open their new places under Applications", async ({ authPage: page }) => {
	// Notifications and emails already stored still carry these addresses.
	await page.goto("/dashboard/career?schedule=new");
	await expect(page).toHaveURL(/\/dashboard\/applications\?view=roles&schedule=new$/);

	await page.goto("/dashboard/career/offers");
	await expect(page).toHaveURL(/\/dashboard\/applications\/offers$/);
	await expect(page.getByRole("heading", { name: "Offers", level: 1 })).toBeVisible();

	await page.goto("/dashboard/career");
	await expect(page.getByRole("heading", { name: "Prepare", level: 1 })).toBeVisible();
	await expect(page.getByRole("link", { name: /Question bank/ }).first()).toBeVisible();
});

// Role searches used to send the place inside the query to a worldwide search, so Indonesian users got foreign roles.
// A search now keeps a country (Indonesia unless changed) and an optional region in that country.
test("a role search keeps its country and region", async ({ authPage: page }) => {
	const connected = await page.request.put("/api/openapi/integrations/web-access", {
		data: { provider: "exa", apiKey: "fake-exa-e2e-key" },
	});
	await expect(connected).toBeOK();

	await page.goto("/dashboard/applications?view=roles&schedule=new");
	const sheet = page.getByRole("dialog", { name: "New schedule" });
	await expect(sheet.getByLabel("Country")).toHaveValue("ID");
	await sheet.getByLabel("Look for").fill("Staff admin");
	await sheet.getByLabel("Region").fill("Bandung");
	await sheet.getByRole("button", { name: "Save schedule" }).click();
	await expect(sheet).toBeHidden();

	const schedules = await page.request.get("/api/openapi/career/schedules");
	await expect(schedules).toBeOK();
	const [saved] = (await schedules.json()) as { id: string; country: string | null; region: string }[];
	expect(saved).toMatchObject({ country: "ID", region: "Bandung" });

	await page.goto(`/dashboard/applications?view=roles&schedule=${saved?.id}`);
	const edit = page.getByRole("dialog", { name: "Edit schedule" });
	await expect(edit.getByLabel("Region")).toHaveValue("Bandung");
	await edit.getByLabel("Country").selectOption("any");
	await expect(edit.getByLabel("Region")).toHaveCount(0);
	await edit.getByRole("button", { name: "Save schedule" }).click();
	await expect(edit).toBeHidden();
	const after = (await (await page.request.get("/api/openapi/career/schedules")).json()) as {
		country: string | null;
		region: string;
	}[];
	expect(after[0]).toMatchObject({ country: null, region: "" });
});

// The empty openings view said "nothing is applied for until you choose" twice, a line apart.
test("the empty openings view says nothing is applied for only once", async ({ authPage: page }) => {
	await page.goto("/dashboard/applications?view=roles&locale=en-US");
	await expect(page.getByRole("button", { name: "Set up automatic search" })).toBeVisible();

	await expect(page.getByText(/until you (?:choose|pick)/)).toHaveCount(1);
	// The schedules panel keeps every kind, but on Openings its empty line only invites a search.
	await expect(
		page.getByText("Nothing scheduled. Add a search to find roles each morning.", { exact: true }),
	).toBeVisible();
});
