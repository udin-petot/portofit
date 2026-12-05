import type { Application } from "./types";
import type { InterviewTimelineEntry } from "@reactive-resume/schema/applications/data";
import type { IconName } from "@reactive-resume/ui/components/icon";
import { plural, t } from "@lingui/core/macro";
import { interviewKindOf, isInterview } from "./interviews";
import { getClosedReasonLabel } from "./stages";

const DAY_MS = 86_400_000;

/** Days without a reply after applying before a follow-up is suggested. */
const FOLLOW_UP_AFTER_DAYS = 10;

type NextStepSource = Pick<Application, "status" | "activity" | "followUpAt" | "followUpNote" | "appliedAt">;

/**
 * What an application needs next, derived rather than stored: the earliest interview still to come, else the
 * follow-up date, else how long it has been waiting. Closed applications need nothing.
 */
export type NextStep =
	| { kind: "interview"; interview: InterviewTimelineEntry; at: Date }
	| { kind: "follow-up"; at: Date; note: string; overdue: boolean }
	| { kind: "no-reply"; days: number }
	/** Still within the wait; an application at Applied gets the day a follow-up becomes reasonable. */
	| { kind: "waiting"; days: number; followUpOn?: Date }
	| { kind: "not-applied" }
	| { kind: "closed" };

/** When the application entered its current stage (its latest entry for that stage), or when it was added. */
function stageSince(application: Pick<Application, "status" | "activity" | "appliedAt">): Date {
	const entries = application.activity
		.filter((entry) => entry.type === "stage" && entry.stage === application.status)
		.map((entry) => new Date(entry.at).getTime());
	return new Date(entries.length > 0 ? Math.max(...entries) : new Date(application.appliedAt).getTime());
}

const daysBetween = (from: Date, to: Date) => Math.max(0, Math.floor((to.getTime() - from.getTime()) / DAY_MS));

/** Whole days the application has spent in its current stage. */
export const daysInStage = (application: Pick<Application, "status" | "activity" | "appliedAt">, now = new Date()) =>
	daysBetween(stageSince(application), now);

export function getNextStep(application: NextStepSource, now = new Date()): NextStep {
	if (application.status === "closed") return { kind: "closed" };

	const upcoming = application.activity
		.filter(isInterview)
		.map((interview) => ({ interview, at: new Date(interview.at) }))
		.filter(({ interview, at }) => at.getTime() + interview.durationMinutes * 60_000 >= now.getTime())
		.sort((a, b) => a.at.getTime() - b.at.getTime())[0];
	if (upcoming) return { kind: "interview", ...upcoming };

	if (application.followUpAt) {
		const at = new Date(application.followUpAt);
		return { kind: "follow-up", at, note: application.followUpNote ?? "", overdue: at.getTime() < now.getTime() };
	}

	if (application.status === "saved") return { kind: "not-applied" };

	const days = daysInStage(application, now);
	if (application.status !== "applied") return { kind: "waiting", days };
	if (days >= FOLLOW_UP_AFTER_DAYS) return { kind: "no-reply", days };
	const followUpOn = new Date(stageSince(application).getTime() + FOLLOW_UP_AFTER_DAYS * DAY_MS);
	return { kind: "waiting", days, followUpOn };
}

export type NextStepText = { icon: IconName; title: string; sub: string; tone: "normal" | "warn" | "muted" };

const formatWhen = (date: Date, locale: string, withTime: boolean) =>
	date.toLocaleString(locale, {
		weekday: "short",
		day: "numeric",
		month: "short",
		...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
	});

/** How long an application has waited at its stage, as the line under its next step. */
const waitedFor = (days: number) =>
	days === 0
		? t`Waiting to hear back`
		: plural(days, { one: "Waiting to hear back for # day", other: "Waiting to hear back for # days" });

/**
 * How a next step reads in the list, on cards and in the detail sheet: the title is what to do, the line under it is
 * where the application stands.
 */
export function describeNextStep(
	step: NextStep,
	application: Pick<Application, "status" | "closedReason">,
	locale: string,
): NextStepText {
	switch (step.kind) {
		case "interview": {
			const kind = interviewKindOf(step.interview.kind)?.label ?? step.interview.kind;
			const where = step.interview.location ? ` · ${step.interview.location}` : "";
			return {
				icon: "calendar-dot",
				title: t`${kind} interview`,
				sub: `${formatWhen(step.at, locale, true)}${where}`,
				tone: "normal",
			};
		}
		case "follow-up":
			return {
				icon: step.overdue ? "clock" : "calendar-dot",
				title: step.note || t`Follow up`,
				sub: formatWhen(step.at, locale, false),
				tone: step.overdue ? "warn" : "normal",
			};
		case "no-reply":
			return {
				icon: "clock",
				title: t`Send a short follow-up`,
				sub: plural(step.days, { one: "No reply in # day", other: "No reply in # days" }),
				tone: "warn",
			};
		case "waiting": {
			if (step.followUpOn) {
				const on = formatWhen(step.followUpOn, locale, false);
				return {
					icon: "calendar-dot",
					title: t`Follow up on ${on}`,
					sub:
						step.days === 0
							? t`Applied today`
							: plural(step.days, { one: "Applied # day ago", other: "Applied # days ago" }),
					tone: "normal",
				};
			}
			const title =
				application.status === "offer"
					? t`Reply to the offer`
					: application.status === "interview"
						? t`Practise for the next round`
						: t`Practise for the interview`;
			return {
				icon: application.status === "offer" ? "envelope-simple" : "microphone",
				title,
				sub: waitedFor(step.days),
				tone: "normal",
			};
		}
		case "not-applied":
			return {
				icon: "bookmark-simple",
				title: t`Prepare and send your application`,
				sub: t`Not applied yet`,
				tone: "muted",
			};
		case "closed":
			return {
				icon: "check",
				title: application.closedReason ? getClosedReasonLabel(application.closedReason) : t`Closed`,
				sub: "",
				tone: "muted",
			};
	}
}
