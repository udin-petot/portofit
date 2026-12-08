import type { User } from "better-auth";
import { z } from "zod";
import { adminProcedure, protectedProcedure } from "../../context";
import { feedbackDto } from "../../dto/feedback";
import { feedbackSubmitRateLimit } from "../../middleware/rate-limit";
import { feedbackService } from "./service";

function roleOf(user: User | null | undefined) {
	return (user as { role?: string | null } | null | undefined)?.role ?? null;
}

export const feedbackRouter = {
	submit: protectedProcedure
		.route({
			method: "POST",
			path: "/feedback",
			tags: ["Feedback"],
			operationId: "submitFeedback",
			summary: "Send feedback",
			description:
				"Stores a star rating given after a resume download, or a message sent from the help panel. Only the page's path is kept.",
			successDescription: "The feedback was stored.",
		})
		.input(feedbackDto.submit.input)
		.use(feedbackSubmitRateLimit)
		.output(feedbackDto.submit.output)
		.handler(({ context, input }) => feedbackService.submit(context.user.id, input)),

	status: protectedProcedure
		.route({
			method: "GET",
			path: "/feedback/status",
			tags: ["Feedback"],
			operationId: "getFeedbackStatus",
			summary: "Whether the user already rated a download",
			successDescription: "Whether a download rating exists for this account.",
		})
		.input(z.object({}).optional())
		.output(feedbackDto.status.output)
		.handler(({ context }) => feedbackService.status(context.user.id)),

	adminList: adminProcedure
		.route({
			method: "GET",
			path: "/admin/feedback",
			tags: ["Feedback"],
			operationId: "adminListFeedback",
			summary: "List user feedback for the admin console",
			description: "Newest feedback with its sender, the unread count and star totals. Requires the admin role.",
			successDescription: "Feedback items, unread count and rating totals.",
		})
		.input(feedbackDto.adminList.input)
		.output(feedbackDto.adminList.output)
		.handler(({ context, input }) => feedbackService.adminList({ ...input, role: roleOf(context.user) })),

	adminMarkRead: adminProcedure
		.route({
			method: "POST",
			path: "/admin/feedback/read",
			tags: ["Feedback"],
			operationId: "adminMarkFeedbackRead",
			summary: "Mark one feedback item as read",
			description: "Sets when the item was read; marking it again changes nothing. Requires the admin role.",
			successDescription: "The item is marked read.",
		})
		.input(feedbackDto.adminMarkRead.input)
		.output(feedbackDto.adminMarkRead.output)
		.handler(({ context, input }) => feedbackService.adminMarkRead({ id: input.id, role: roleOf(context.user) })),
};
