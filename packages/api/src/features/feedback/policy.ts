import type { FeedbackSubmitInput } from "../../dto/feedback";

const PAGE_MAX = 200;

/** Only the pathname of where feedback was sent: no query string, no hash, nothing that is not a path. */
export function pageOf(value: string | undefined): string | null {
	if (!value) return null;
	let path: string;
	try {
		path = new URL(value, "https://portofit.invalid").pathname;
	} catch {
		return null;
	}
	if (!value.startsWith("/") && !/^https?:\/\//i.test(value)) return null;
	return path.slice(0, PAGE_MAX) || null;
}

export function toFeedbackRow(userId: string, input: FeedbackSubmitInput) {
	const message = input.message?.trim() || null;
	const page = pageOf(input.page);
	if (input.source === "download") {
		return { userId, source: "download" as const, rating: input.rating, category: null, message, page };
	}
	return { userId, source: "bantuan" as const, rating: null, category: input.category, message, page };
}

/** Stars counted from 1 to 5, and the average to one decimal; no average before the first rating. */
export function ratingStats(rows: { rating: number; count: number }[]) {
	const distribution = [0, 0, 0, 0, 0];
	for (const { rating, count } of rows) {
		if (rating >= 1 && rating <= 5) distribution[rating - 1] = (distribution[rating - 1] ?? 0) + count;
	}
	const count = distribution.reduce((sum, value) => sum + value, 0);
	const total = distribution.reduce((sum, value, index) => sum + value * (index + 1), 0);
	return { count, average: count ? Math.round((total / count) * 10) / 10 : null, distribution };
}
