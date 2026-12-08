import type { AnyProcedure } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProcedureClient } from "@orpc/server";

const mocks = vi.hoisted(() => ({
	submit: vi.fn(),
	status: vi.fn(),
	adminList: vi.fn(),
	adminMarkRead: vi.fn(),
}));

vi.mock("@reactive-resume/auth/config", () => ({ auth: { api: {} }, verifyOAuthToken: vi.fn() }));
vi.mock("@reactive-resume/db/client", () => ({ db: {} }));
vi.mock("./service", () => ({ feedbackService: mocks }));

const { feedbackRouter } = await import("./router");

const contextFor = (role: "admin" | "user") => ({
	locale: "en-US" as const,
	reqHeaders: new Headers(),
	authentication: {
		user: {
			id: `${role}-id`,
			name: "Someone",
			email: "someone@example.test",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
			role,
		},
		method: "session" as const,
		permissions: ["read", "write", "delete"] as const,
	},
});

beforeEach(() => {
	vi.clearAllMocks();
});

describe("feedback router", () => {
	it("stores feedback under the signed-in user, never one named in the input", async () => {
		mocks.submit.mockResolvedValue({ ok: true });
		const submit = createProcedureClient(feedbackRouter.submit, { context: contextFor("user") });
		await submit({ source: "download", rating: 5, userId: "someone-else" } as never);
		expect(mocks.submit).toHaveBeenCalledWith("user-id", expect.objectContaining({ source: "download", rating: 5 }));
		expect(mocks.submit.mock.calls[0]?.[1]).not.toHaveProperty("userId");
	});

	it("refuses feedback without a session", async () => {
		const submit = createProcedureClient(feedbackRouter.submit, {
			context: { locale: "en-US", reqHeaders: new Headers() },
		});
		await expect(submit({ source: "download", rating: 5 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
		expect(mocks.submit).not.toHaveBeenCalled();
	});

	it.each(["adminList", "adminMarkRead"] as const)("%s refuses a non-admin session", async (name) => {
		const procedure: AnyProcedure = feedbackRouter[name];
		const call = createProcedureClient(procedure, { context: contextFor("user") });
		await expect(call({ id: "f1" } as never)).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(mocks[name]).not.toHaveBeenCalled();
	});

	it("lets an admin read the list", async () => {
		mocks.adminList.mockResolvedValue({
			items: [],
			unread: 0,
			ratings: { count: 0, average: null, distribution: [0, 0, 0, 0, 0] },
		});
		const list = createProcedureClient(feedbackRouter.adminList, { context: contextFor("admin") });
		await expect(list({})).resolves.toMatchObject({ unread: 0 });
		expect(mocks.adminList).toHaveBeenCalledWith(expect.objectContaining({ role: "admin" }));
	});
});
