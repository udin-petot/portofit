import { z } from "zod";

export const FEEDBACK_CATEGORIES = ["saran", "masalah", "lainnya"] as const;
export const FEEDBACK_SOURCES = ["download", "bantuan"] as const;

const message = z.string().trim().max(2000);
// Pathname only; the service drops anything else. Bounded so a long URL can't bloat the row.
const page = z.string().max(2000).optional();

const submitInput = z.discriminatedUnion("source", [
	z.object({
		source: z.literal("download"),
		rating: z.number().int().min(1).max(5),
		message: message.optional(),
		page,
	}),
	z.object({
		source: z.literal("bantuan"),
		category: z.enum(FEEDBACK_CATEGORIES),
		message: message.min(1),
		page,
	}),
]);

const itemSchema = z.object({
	id: z.string(),
	source: z.enum(FEEDBACK_SOURCES),
	category: z.enum(FEEDBACK_CATEGORIES).nullable(),
	rating: z.number().int().nullable(),
	message: z.string().nullable(),
	page: z.string().nullable(),
	createdAt: z.date(),
	readAt: z.date().nullable(),
	user: z.object({ name: z.string(), email: z.string() }).nullable(),
});

export type FeedbackSubmitInput = z.infer<typeof submitInput>;

export const feedbackDto = {
	submit: { input: submitInput, output: z.object({ ok: z.literal(true) }) },
	status: { output: z.object({ ratedDownload: z.boolean() }) },
	adminList: {
		input: z.object({
			source: z.enum(FEEDBACK_SOURCES).optional(),
			unread: z.boolean().optional(),
		}),
		output: z.object({
			items: z.array(itemSchema),
			unread: z.number().int(),
			ratings: z.object({
				count: z.number().int(),
				average: z.number().nullable(),
				distribution: z.array(z.number().int()),
			}),
		}),
	},
	adminMarkRead: { input: z.object({ id: z.string().min(1) }), output: z.object({ ok: z.literal(true) }) },
};
