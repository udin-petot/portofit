import type { FeedbackSubmitInput } from "../../dto/feedback";
import { ORPCError } from "@orpc/server";
import { and, count, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import { feedback, user } from "@reactive-resume/db/schema";
import { ratingStats, toFeedbackRow } from "./policy";

/** The newest this many are listed; older feedback stays stored and still counts in the star totals. */
const LIST_LIMIT = 200;

function assertAdmin(role: string | null | undefined) {
	if (role !== "admin") throw new ORPCError("FORBIDDEN", { message: "Butuh peran admin untuk tindakan ini." });
}

type Source = "download" | "bantuan";
type Category = "saran" | "masalah" | "lainnya";

export const feedbackService = {
	async submit(userId: string, input: FeedbackSubmitInput) {
		await db.insert(feedback).values(toFeedbackRow(userId, input));
		return { ok: true as const };
	},

	/** Whether this account already rated a download; the rating dialog then stays closed for good. */
	async status(userId: string) {
		const [row] = await db
			.select({ id: feedback.id })
			.from(feedback)
			.where(and(eq(feedback.userId, userId), eq(feedback.source, "download")))
			.limit(1);
		return { ratedDownload: Boolean(row) };
	},

	async adminList(input: {
		role: string | null | undefined;
		source?: Source | undefined;
		unread?: boolean | undefined;
	}) {
		assertAdmin(input.role);

		const filters = [
			input.source ? eq(feedback.source, input.source) : undefined,
			input.unread ? isNull(feedback.readAt) : undefined,
		].filter((value) => value !== undefined);

		const [rows, unreadRows, ratingRows] = await Promise.all([
			db
				.select({
					id: feedback.id,
					source: feedback.source,
					category: feedback.category,
					rating: feedback.rating,
					message: feedback.message,
					page: feedback.page,
					createdAt: feedback.createdAt,
					readAt: feedback.readAt,
					userName: user.name,
					userEmail: user.email,
				})
				.from(feedback)
				.leftJoin(user, eq(user.id, feedback.userId))
				.where(filters.length ? and(...filters) : undefined)
				.orderBy(desc(feedback.createdAt))
				.limit(LIST_LIMIT),
			db.select({ value: count() }).from(feedback).where(isNull(feedback.readAt)),
			db
				.select({ rating: feedback.rating, count: sql<number>`count(*)::int` })
				.from(feedback)
				.where(and(eq(feedback.source, "download"), isNotNull(feedback.rating)))
				.groupBy(feedback.rating),
		]);

		return {
			items: rows.map((row) => ({
				id: row.id,
				source: row.source as Source,
				category: (row.category as Category | null) ?? null,
				rating: row.rating,
				message: row.message,
				page: row.page,
				createdAt: row.createdAt,
				readAt: row.readAt,
				user: row.userName !== null && row.userEmail !== null ? { name: row.userName, email: row.userEmail } : null,
			})),
			unread: unreadRows[0]?.value ?? 0,
			ratings: ratingStats(ratingRows.map((row) => ({ rating: row.rating ?? 0, count: row.count }))),
		};
	},

	/** Idempotent: marking read twice keeps the first time it was read. */
	async adminMarkRead(input: { role: string | null | undefined; id: string }) {
		assertAdmin(input.role);
		await db
			.update(feedback)
			.set({ readAt: new Date() })
			.where(and(eq(feedback.id, input.id), isNull(feedback.readAt)));
		return { ok: true as const };
	},
};
