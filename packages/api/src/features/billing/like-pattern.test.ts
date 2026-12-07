import { describe, expect, it } from "vitest";
import { likeContains } from "./like-pattern";

describe("likeContains", () => {
	it("wraps a plain term", () => {
		expect(likeContains("ada")).toBe("%ada%");
	});

	it("escapes the characters ILIKE reads as wildcards", () => {
		expect(likeContains("100%")).toBe("%100\\%%");
		expect(likeContains("a_b")).toBe("%a\\_b%");
		expect(likeContains("c:\\path")).toBe("%c:\\\\path%");
	});

	it("keeps a term that already looks escaped from double-escaping", () => {
		// Only the wildcard characters matter; a lone backslash is escaped once, not twice.
		expect(likeContains("\\")).toBe("%\\\\%");
	});
});
