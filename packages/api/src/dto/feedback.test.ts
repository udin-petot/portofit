import { describe, expect, it } from "vitest";
import { feedbackDto } from "./feedback";

const submit = feedbackDto.submit.input;

describe("feedback submit input", () => {
	it("takes a 1–5 rating after a download, with or without a comment", () => {
		expect(submit.parse({ source: "download", rating: 4 })).toMatchObject({ source: "download", rating: 4 });
		expect(submit.parse({ source: "download", rating: 5, message: "  mantap  " })).toMatchObject({ message: "mantap" });
	});

	it("refuses a rating outside 1–5 or a fraction", () => {
		for (const rating of [0, 6, 3.5]) {
			expect(submit.safeParse({ source: "download", rating }).success).toBe(false);
		}
		expect(submit.safeParse({ source: "download" }).success).toBe(false);
	});

	it("needs a category and a message from the help panel", () => {
		expect(submit.parse({ source: "bantuan", category: "saran", message: "tambah template" })).toMatchObject({
			category: "saran",
		});
		expect(submit.safeParse({ source: "bantuan", category: "saran", message: "   " }).success).toBe(false);
		expect(submit.safeParse({ source: "bantuan", category: "pujian", message: "ok" }).success).toBe(false);
		expect(submit.safeParse({ source: "bantuan", message: "ok" }).success).toBe(false);
	});

	it("caps a message at 2000 characters", () => {
		expect(submit.safeParse({ source: "bantuan", category: "lainnya", message: "a".repeat(2001) }).success).toBe(false);
		expect(submit.safeParse({ source: "download", rating: 3, message: "a".repeat(2001) }).success).toBe(false);
	});
});
