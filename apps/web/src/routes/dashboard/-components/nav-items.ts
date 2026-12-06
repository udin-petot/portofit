import type { IconName } from "@reactive-resume/ui/components/icon";
import { t } from "@lingui/core/macro";

export type NavItem = {
	to:
		| "/dashboard"
		| "/dashboard/applications"
		| "/dashboard/career"
		| "/dashboard/career/asisten/{-$conversationId}"
		| "/dashboard/jatah"
		| "/dashboard/transaksi"
		| "/dashboard/trash"
		| "/dashboard/akun"
		| "/dashboard/settings"
		| "/dashboard/beli-kredit"
		| "/admin";
	icon: IconName;
	label: string;
	count?: number;
};

type NavItemsInput = {
	counts: { resume: number; letter: number; trash: number } | undefined;
	notifications: { readAt: Date | string | null }[] | undefined;
	isAdmin: boolean;
};

/**
 * Applications counts what waits for the user there (unread notices in Needs action), so nothing shows at zero.
 * Prepare (the career routes) has no count: nothing in it asks for action. Coach is one of Prepare's places, but it
 * is a product people pay for, so it also gets its own item, one click from anywhere.
 */
export function buildNavItems({ counts, notifications, isAdmin }: NavItemsInput) {
	const unread = notifications?.filter((notification) => !notification.readAt).length ?? 0;
	const items: NavItem[] = [
		{
			to: "/dashboard",
			icon: "file-text",
			label: t`Documents`,
			...(counts ? { count: counts.resume + counts.letter } : {}),
		},
		{
			to: "/dashboard/applications",
			icon: "briefcase",
			label: t`Applications`,
			...(unread ? { count: unread } : {}),
		},
		{ to: "/dashboard/career", icon: "compass", label: t`Prepare` },
		{ to: "/dashboard/career/asisten/{-$conversationId}", icon: "sparkle", label: t`AI Assistant` },
		{ to: "/dashboard/beli-kredit", icon: "tag", label: t`Buy credits` },
	];
	if (isAdmin) items.push({ to: "/admin", icon: "key", label: t`Admin` });
	const trash: NavItem | null = counts?.trash
		? { to: "/dashboard/trash", icon: "trash", label: t`Trash`, count: counts.trash }
		: null;

	return { items, trash };
}

/** Coach's chats live under Prepare's routes; with Coach in the nav, Prepare is not the current item there. */
export function isCoachPath(pathname: string) {
	return /^\/dashboard\/career\/asisten(\/|$)/.test(pathname);
}

/**
 * Help floats in the bottom-right corner. Coach is a chat whose composer and privacy line sit there at every width,
 * and on phones settings and account forms end there too; those pages leave Help out.
 */
export function hidesSupport(pathname: string, { mobile }: { mobile: boolean }) {
	if (isCoachPath(pathname)) return true;
	return mobile && /^\/dashboard\/(settings|akun)(\/|$)/.test(pathname);
}

// Pages under /dashboard/applications that are not one application's workspace.
const APPLICATIONS_PAGES = new Set(["trash", "offers", "start"]);

/** An application's workspace is full screen on phones, with no tab bar; Trash and Offers keep it. */
export function isApplicationWorkspacePath(pathname: string) {
	const segment = /^\/dashboard\/applications\/([^/]+)/.exec(pathname)?.[1];
	return segment !== undefined && !APPLICATIONS_PAGES.has(segment);
}
