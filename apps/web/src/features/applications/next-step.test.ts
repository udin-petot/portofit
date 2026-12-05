import type { Application } from "./types";
import { beforeAll, describe, expect, it } from "vitest";
import { i18n } from "@lingui/core";
import { describeNextStep, getNextStep } from "./next-step";

const NOW = new Date("2026-09-28T12:00:00Z");
const day = (offset: number) => new Date(NOW.getTime() + offset * 86_400_000);

type Source = Parameters<typeof getNextStep>[0];

const application = (patch: Partial<Source> = {}): Source => ({
	status: "applied",
	activity: [{ id: "s1", type: "stage", stage: "applied", at: day(-3) }],
	followUpAt: null,
	followUpNote: null,
	appliedAt: day(-3),
	...patch,
});

const interview = (at: Date, id = "i1"): Application["activity"][number] => ({
	id,
	type: "interview",
	at,
	kind: "onsite",
	durationMinutes: 60,
	location: "",
	notes: "",
	participants: [],
	audience: "other",
	timezone: "UTC",
});

describe("getNextStep", () => {
	it("puts the earliest interview still to come first", () => {
		const step = getNextStep(
			application({
				status: "interview",
				followUpAt: day(1),
				activity: [interview(day(-2), "past"), interview(day(5), "later"), interview(day(2), "soon")],
			}),
			NOW,
		);
		expect(step).toMatchObject({ kind: "interview", interview: { id: "soon" } });
	});

	it("suggests a follow-up after ten days without a reply, and counts the wait before that", () => {
		expect(getNextStep(application(), NOW)).toEqual({ kind: "waiting", days: 3, followUpOn: day(7) });
		const quiet = application({ activity: [{ id: "s1", type: "stage", stage: "applied", at: day(-12) }] });
		expect(getNextStep(quiet, NOW)).toEqual({ kind: "no-reply", days: 12 });
	});
});

describe("describeNextStep", () => {
	beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));

	const text = (patch: Partial<Source> & { closedReason?: Application["closedReason"] } = {}) => {
		const { closedReason = null, ...source } = patch;
		const app = application(source);
		return describeNextStep(getNextStep(app, NOW), { status: app.status, closedReason }, "en-US");
	};
	const inStage = (status: Source["status"], days: number): Partial<Source> => ({
		status,
		activity: [{ id: "s1", type: "stage", stage: status, at: day(-days) }],
	});

	it("names what to do, with where the application stands underneath", () => {
		expect(text({ status: "saved", activity: [] })).toMatchObject({
			title: "Prepare and send your application",
			sub: "Not applied yet",
		});
		expect(text(inStage("applied", 12))).toMatchObject({ title: "Send a short follow-up", sub: "No reply in 12 days" });
		expect(text(inStage("screening", 2))).toMatchObject({
			title: "Practise for the interview",
			sub: "Waiting to hear back for 2 days",
		});
		expect(text(inStage("interview", 1))).toMatchObject({
			title: "Practise for the next round",
			sub: "Waiting to hear back for 1 day",
		});
		expect(text(inStage("offer", 0))).toMatchObject({ title: "Reply to the offer", sub: "Waiting to hear back" });
	});

	it("dates the follow-up for a recent application", () => {
		const followUpOn = day(7).toLocaleString("en-US", { weekday: "short", day: "numeric", month: "short" });
		expect(text()).toMatchObject({ title: `Follow up on ${followUpOn}`, sub: "Applied 3 days ago" });
		expect(text(inStage("applied", 0)).sub).toBe("Applied today");
	});
});
