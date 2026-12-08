import { describe, expect, it } from "vitest";
import { pageOf, ratingStats, toFeedbackRow } from "./policy";

describe("pageOf", () => {
	it("keeps only the pathname, so no query string or hash leaves the browser's URL", () => {
		expect(pageOf("/builder/abc?token=x#top")).toBe("/builder/abc");
		expect(pageOf("https://www.portofit.tech/dashboard?x=1")).toBe("/dashboard");
	});

	it("drops anything that is not a path and trims long ones", () => {
		expect(pageOf(undefined)).toBeNull();
		expect(pageOf("")).toBeNull();
		expect(pageOf("javascript:alert(1)")).toBeNull();
		expect(pageOf(`/${"a".repeat(400)}`)).toHaveLength(200);
	});
});

describe("toFeedbackRow", () => {
	it("stores a download rating without a category, and an empty comment as none", () => {
		expect(toFeedbackRow("u1", { source: "download", rating: 4, message: "", page: "/builder/x?y" })).toEqual({
			userId: "u1",
			source: "download",
			rating: 4,
			category: null,
			message: null,
			page: "/builder/x",
		});
	});

	it("stores a help-panel message without a rating", () => {
		expect(toFeedbackRow("u1", { source: "bantuan", category: "masalah", message: "tombol ketutup" })).toEqual({
			userId: "u1",
			source: "bantuan",
			rating: null,
			category: "masalah",
			message: "tombol ketutup",
			page: null,
		});
	});
});

describe("ratingStats", () => {
	it("counts each star and averages to one decimal", () => {
		expect(
			ratingStats([
				{ rating: 5, count: 2 },
				{ rating: 4, count: 1 },
				{ rating: 3, count: 1 },
				{ rating: 1, count: 1 },
			]),
		).toEqual({ count: 5, average: 3.6, distribution: [1, 0, 1, 1, 2] });
	});

	it("has no average before the first rating", () => {
		expect(ratingStats([])).toEqual({ count: 0, average: null, distribution: [0, 0, 0, 0, 0] });
	});
});
