import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ grantWelcomeCredit: vi.fn() }));

vi.mock("./welcome-credit", async (importOriginal) => ({
	...(await importOriginal<typeof import("./welcome-credit")>()),
	grantWelcomeCredit: mocks.grantWelcomeCredit,
}));

const { auth } = await import("./config");

const user = {
	id: "user-1",
	name: "New",
	email: "new@example.test",
	emailVerified: true,
	isAnonymous: false,
	createdAt: new Date(),
	updatedAt: new Date(),
};

// UX-06: every way an account gets a verified address hands out the welcome credit, which itself stays idempotent.
describe("welcome credit wiring", () => {
	beforeEach(() => {
		mocks.grantWelcomeCredit.mockReset().mockResolvedValue(true);
	});

	// A Google sign-up arrives verified.
	it("checks a newly created account", async () => {
		await auth.options.databaseHooks?.user?.create?.after?.(user as never);
		expect(mocks.grantWelcomeCredit).toHaveBeenCalledExactlyOnceWith(user);
	});

	// The emailed link and a provider linked to an unverified account both update the user.
	it("checks an updated account", async () => {
		await auth.options.databaseHooks?.user?.update?.after?.(user as never);
		expect(mocks.grantWelcomeCredit).toHaveBeenCalledExactlyOnceWith(user);
	});

	// A failed grant must not fail the sign-up or the verification around it.
	it("swallows a failed grant", async () => {
		mocks.grantWelcomeCredit.mockRejectedValueOnce(new Error("database down"));
		const error = vi.spyOn(console, "error").mockImplementation(() => {});

		await expect(auth.options.databaseHooks?.user?.update?.after?.(user as never)).resolves.toBeUndefined();
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});
});
