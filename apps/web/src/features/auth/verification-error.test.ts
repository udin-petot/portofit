import { describe, expect, it } from "vitest";
import { isUnverifiedError } from "./verification-error";

describe("isUnverifiedError", () => {
	it("mengenali kode EMAIL_NOT_VERIFIED", () => {
		expect(isUnverifiedError({ code: "EMAIL_NOT_VERIFIED", message: "Email not verified" })).toBe(true);
	});

	it("mengenali pesan tanpa kode", () => {
		expect(isUnverifiedError({ message: "Email not verified" })).toBe(true);
	});

	it("menolak galat lain", () => {
		expect(isUnverifiedError({ code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" })).toBe(false);
		expect(isUnverifiedError(null)).toBe(false);
	});
});
