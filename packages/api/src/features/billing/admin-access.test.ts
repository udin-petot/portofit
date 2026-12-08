import type { AnyProcedure } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProcedureClient } from "@orpc/server";

const mocks = vi.hoisted(() => ({
	adminAdjustCredits: vi.fn(),
	downloadInvoice: vi.fn(),
}));

vi.mock("@reactive-resume/auth/config", () => ({ auth: { api: {} }, verifyOAuthToken: vi.fn() }));
vi.mock("@reactive-resume/db/client", () => ({ db: {} }));
vi.mock("./jobs", () => ({ listJobRuns: vi.fn(), runBillingJob: vi.fn() }));
vi.mock("./service", () => ({
	assertAdmin: vi.fn(),
	billingService: { adminAdjustCredits: mocks.adminAdjustCredits },
}));
vi.mock("../finance/service", () => ({ financeService: {} }));
vi.mock("../usage/service", () => ({ usageService: {} }));
vi.mock("../feedback/service", () => ({ feedbackService: {} }));
vi.mock("../invoice/service", () => ({
	downloadInvoice: mocks.downloadInvoice,
	issueInvoiceForOrder: vi.fn(),
	listInvoices: vi.fn(),
	previewInvoice: vi.fn(),
	resendInvoiceEmail: vi.fn(),
}));

const { billingRouter } = await import("./router");
const { financeRouter } = await import("../finance/router");
const { invoiceRouter } = await import("../invoice/router");
const { usageRouter } = await import("../usage/router");
const { feedbackRouter } = await import("../feedback/router");

type Method = "apiKey" | "bearer" | "session";

const contextFor = (method: Method, role: "admin" | "user") => ({
	locale: "en-US" as const,
	reqHeaders: new Headers(),
	authentication: {
		user: {
			id: "actor",
			name: "Actor",
			email: "actor@example.test",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
			role,
		},
		method,
		permissions: ["read", "write", "delete"] as const,
	},
});

const adminProcedures: [string, AnyProcedure][] = [
	...Object.entries(billingRouter).filter(([name]) => name.startsWith("admin")),
	...Object.entries(financeRouter),
	["adminResend", invoiceRouter.adminResend],
	["adminIssue", invoiceRouter.adminIssue],
	["usageSummary", usageRouter.summary],
	["feedbackAdminList", feedbackRouter.adminList],
	["feedbackAdminMarkRead", feedbackRouter.adminMarkRead],
];

beforeEach(() => {
	vi.clearAllMocks();
});

describe("admin procedures", () => {
	it("cover every admin route this test is meant to guard", () => {
		expect(adminProcedures).toHaveLength(25);
	});

	it.each(
		adminProcedures.flatMap(([name, procedure]) =>
			(["apiKey", "bearer"] as const).map((m) => [name, m, procedure] as const),
		),
	)("%s refuses an admin's %s credential", async (_name, method, procedure) => {
		const call = createProcedureClient(procedure, { context: contextFor(method, "admin") });
		await expect(call(undefined as never)).rejects.toMatchObject({ code: "FORBIDDEN" });
	});

	it("lets an admin adjust credits from a browser session", async () => {
		mocks.adminAdjustCredits.mockResolvedValue({ ok: true, balances: { application: 2, interview: 0, coach: 0 } });
		const adjust = createProcedureClient(billingRouter.adminAdjustCredits, { context: contextFor("session", "admin") });

		await expect(
			adjust({ userId: "target", kind: "application", delta: 1, reason: "goodwill" }),
		).resolves.toMatchObject({
			ok: true,
		});
		expect(mocks.adminAdjustCredits).toHaveBeenCalledOnce();
	});

	it.each(["apiKey", "bearer"] as const)("never reaches the credit service through %s", async (method) => {
		const adjust = createProcedureClient(billingRouter.adminAdjustCredits, { context: contextFor(method, "admin") });

		await expect(adjust({ userId: "target", kind: "application", delta: 1, reason: "goodwill" })).rejects.toMatchObject(
			{
				code: "FORBIDDEN",
			},
		);
		expect(mocks.adminAdjustCredits).not.toHaveBeenCalled();
	});

	it("refuses a non-admin browser session", async () => {
		const adjust = createProcedureClient(billingRouter.adminAdjustCredits, { context: contextFor("session", "user") });

		await expect(adjust({ userId: "target", kind: "application", delta: 1, reason: "goodwill" })).rejects.toMatchObject(
			{
				code: "FORBIDDEN",
			},
		);
		expect(mocks.adminAdjustCredits).not.toHaveBeenCalled();
	});
});

describe("invoice download", () => {
	it.each([
		["session", true],
		["apiKey", false],
		["bearer", false],
	] as const)("lets an admin read any receipt only from a browser session: %s", async (method, allowAny) => {
		mocks.downloadInvoice.mockResolvedValue({ fileName: "receipt.pdf", pdf: "" });
		const download = createProcedureClient(invoiceRouter.download, { context: contextFor(method, "admin") });

		await download({ invoiceId: "inv-1" });
		expect(mocks.downloadInvoice).toHaveBeenCalledWith({ userId: "actor", invoiceId: "inv-1", allowAny });
	});
});

// SEC-04: spending a credit is a side effect of a paid action on the server, never a call a client makes on its own.
describe("credit spending", () => {
	it("offers no endpoint that spends a credit directly", () => {
		expect(billingRouter).not.toHaveProperty("consumeCredit");
	});
});
