import { beforeEach, expect, it } from "vitest";
import { i18n } from "@lingui/core";
import { buildNavItems, hidesSupport, isApplicationWorkspacePath, isCoachPath } from "./nav-items";

const counts = { resume: 2, letter: 1, trash: 0 };
const unread = { readAt: null };
const read = { readAt: new Date("2026-10-08T10:00:00Z") };

beforeEach(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));

it("names the career routes Prepare and keeps them without a count", () => {
	const { items } = buildNavItems({ counts, notifications: [unread, unread], isAdmin: false });
	const prepare = items.find((item) => item.to === "/dashboard/career");

	expect(prepare).toEqual({ to: "/dashboard/career", icon: "compass", label: "Prepare" });
	expect(items.map((item) => item.label)).toEqual([
		"Documents",
		"Applications",
		"Prepare",
		"AI Assistant",
		"Buy credits",
	]);
});

it("gives AI Assistant its own item, one click from anywhere, without a count", () => {
	const { items } = buildNavItems({ counts, notifications: [unread], isAdmin: false });

	expect(items.find((item) => item.label === "AI Assistant")).toEqual({
		to: "/dashboard/career/asisten/{-$conversationId}",
		icon: "sparkle",
		label: "AI Assistant",
	});
});

it("tells AI Assistant's pages apart from the rest of Prepare", () => {
	expect(isCoachPath("/dashboard/career/asisten")).toBe(true);
	expect(isCoachPath("/dashboard/career/asisten/conversation-1")).toBe(true);
	expect(isCoachPath("/dashboard/career")).toBe(false);
	expect(isCoachPath("/dashboard/career/bank")).toBe(false);
	expect(isCoachPath("/dashboard/career/asistenku")).toBe(false);
});

it("keeps Help off AI Assistant at every width, where it would sit on the composer's privacy line", () => {
	expect(hidesSupport("/dashboard/career/asisten", { mobile: false })).toBe(true);
	expect(hidesSupport("/dashboard/career/asisten/conversation-1", { mobile: false })).toBe(true);
	expect(hidesSupport("/dashboard/career/asisten", { mobile: true })).toBe(true);
	expect(hidesSupport("/dashboard/career", { mobile: false })).toBe(false);
	expect(hidesSupport("/dashboard/applications", { mobile: false })).toBe(false);
});

it("keeps Help off settings and account pages on phones only", () => {
	expect(hidesSupport("/dashboard/settings/preferences", { mobile: true })).toBe(true);
	expect(hidesSupport("/dashboard/akun", { mobile: true })).toBe(true);
	expect(hidesSupport("/dashboard/settings/preferences", { mobile: false })).toBe(false);
	expect(hidesSupport("/dashboard/applications", { mobile: true })).toBe(false);
});

it("counts unread notices on Applications, where Needs action lives, and nothing at zero", () => {
	const applications = (notifications: { readAt: Date | null }[]) =>
		buildNavItems({ counts, notifications, isAdmin: false }).items.find(
			(item) => item.to === "/dashboard/applications",
		);

	expect(applications([unread, unread, read])?.count).toBe(2);
	expect(applications([read])).not.toHaveProperty("count");
	expect(applications([])).not.toHaveProperty("count");
});

it("adds Admin and Trash only when they apply", () => {
	const { items, trash } = buildNavItems({ counts: { ...counts, trash: 3 }, notifications: [], isAdmin: true });

	expect(items.at(-1)?.label).toBe("Admin");
	expect(trash).toMatchObject({ to: "/dashboard/trash", count: 3 });
	expect(buildNavItems({ counts, notifications: [], isAdmin: false }).trash).toBeNull();
});

it("hides the phone tab bar only inside one application's workspace", () => {
	expect(isApplicationWorkspacePath("/dashboard/applications/app-1")).toBe(true);
	expect(isApplicationWorkspacePath("/dashboard/applications/app-1/prepare")).toBe(true);
	expect(isApplicationWorkspacePath("/dashboard/applications")).toBe(false);
	expect(isApplicationWorkspacePath("/dashboard/applications/offers")).toBe(false);
	expect(isApplicationWorkspacePath("/dashboard/applications/trash")).toBe(false);
	expect(isApplicationWorkspacePath("/dashboard/applications/start")).toBe(false);
	expect(isApplicationWorkspacePath("/dashboard/career")).toBe(false);
});
