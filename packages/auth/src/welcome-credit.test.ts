import { describe, expect, it } from "vitest";
import { isWelcomeCreditEligible, WELCOME_CREDIT_SINCE } from "./welcome-credit";

// UX-06: a new account gets one free application credit once its email is verified (decided 2026-12-04).
describe("welcome credit eligibility", () => {
	const fresh = { id: "user-1", emailVerified: true, isAnonymous: false, createdAt: new Date() };

	it("covers a new account with a verified email", () => {
		expect(isWelcomeCreditEligible(fresh)).toBe(true);
	});

	// Verification stops one person from collecting a free credit with every made-up address.
	it("waits for the email to be verified", () => {
		expect(isWelcomeCreditEligible({ ...fresh, emailVerified: false })).toBe(false);
	});

	it("leaves guests out", () => {
		expect(isWelcomeCreditEligible({ ...fresh, isAnonymous: true })).toBe(false);
	});

	// The decision was for new accounts: one made before the credit existed does not get it on its next update.
	it("leaves out accounts made before the credit existed", () => {
		const before = new Date(WELCOME_CREDIT_SINCE.getTime() - 1);
		expect(isWelcomeCreditEligible({ ...fresh, createdAt: before })).toBe(false);
		expect(isWelcomeCreditEligible({ ...fresh, createdAt: WELCOME_CREDIT_SINCE.toISOString() })).toBe(true);
	});
});
