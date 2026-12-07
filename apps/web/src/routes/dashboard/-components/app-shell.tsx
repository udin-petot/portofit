import type { IconName } from "@reactive-resume/ui/components/icon";
import { Dialog } from "@base-ui/react/dialog";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { detectPlatform, useHotkey } from "@tanstack/react-hotkeys";
import { useQuery } from "@tanstack/react-query";
import { Link, useMatchRoute, useRouterState } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@reactive-resume/ui/components/avatar";
import { BrandIcon } from "@reactive-resume/ui/components/brand-icon";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Kbd } from "@reactive-resume/ui/components/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@reactive-resume/ui/components/tooltip";
import { useBreakpoint } from "@reactive-resume/ui/hooks/use-breakpoint";
import { getInitials } from "@reactive-resume/utils/string";
import { cn } from "@reactive-resume/utils/style";
import { buildNavItems, hidesSupport, isApplicationWorkspacePath, isCoachPath, type NavItem } from "./nav-items";
import { MobileTabIndicator } from "@/components/layout/mobile-tab-indicator";
import { useDialogStore } from "@/dialogs/store";
import { GuestBanner } from "@/features/auth/components/guest-banner";
import { VerifyEmailBanner } from "@/features/auth/components/verify-email-banner";
import { useCommandPaletteStore } from "@/features/command-palette/store";
import { isEditableElementFocused } from "@/features/resume/builder/draft";
import { SupportLauncher } from "@/features/support/support-launcher";
import { UserDropdownMenu } from "@/features/user/dropdown-menu";
import { authClient } from "@/libs/auth/client";
import { keyHints } from "@/libs/keyboard";
import { orpc } from "@/libs/orpc/client";

function useNavItems() {
	const { data: counts } = useQuery(orpc.documents.counts.queryOptions());
	const { data: notifications } = useQuery(orpc.career.notifications.queryOptions({ input: {} }));
	const { data: session } = authClient.useSession();
	const isAdmin = ((session?.user as { role?: string | null } | undefined)?.role ?? "user") === "admin";

	return buildNavItems({ counts, notifications, isAdmin });
}

/**
 * Whether the item is the current page: Documents is exact, the others match their section. In the sidebar and rail
 * Coach has its own item, so Prepare steps aside on Coach's pages; the phone tab bar has no Coach tab and keeps it.
 */
function useIsCurrent({ coachApart = false }: { coachApart?: boolean } = {}) {
	const matchRoute = useMatchRoute();
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	return (to: NavItem["to"]) => {
		if (to === "/dashboard/career/asisten/{-$conversationId}") return isCoachPath(pathname);
		if (coachApart && to === "/dashboard/career" && isCoachPath(pathname)) return false;
		return Boolean(matchRoute({ to, fuzzy: to !== "/dashboard" }));
	};
}

/**
 * The app shell for Documents, Trash, Applications and Settings: a 240px sidebar at ≥1024, an icon rail at
 * 640–1023 and a bottom tab bar below 640. An application's workspace is full screen on phones, with its own back
 * link and action bar, so it has no tab bar. N opens New anywhere outside a field.
 */
type AppShellProps = { children: ReactNode };

export function AppShell({ children }: AppShellProps) {
	const breakpoint = useBreakpoint();
	const openDialog = useDialogStore((state) => state.openDialog);
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	// The workspace route pattern also matches /applications/offers and /trash, so the path decides.
	const tabs = breakpoint === "mobile" && !isApplicationWorkspacePath(pathname);
	// On phones the AI Assistant's chat is exactly one screen above the tab bar: only its messages scroll.
	const fullScreenChat = tabs && isCoachPath(pathname);
	const hideSupport = hidesSupport(pathname, { mobile: breakpoint === "mobile" });

	useHotkey("N", () => {
		if (isEditableElementFocused() || useDialogStore.getState().open) return;
		openDialog("document.new", undefined);
	});

	return (
		<div
			className={cn(
				"grid bg-bg",
				fullScreenChat ? "h-svh" : "min-h-svh",
				breakpoint === "mobile"
					? tabs
						? "grid-rows-[minmax(0,1fr)_auto]"
						: ""
					: breakpoint === "tablet"
						? "grid-cols-[64px_minmax(0,1fr)]"
						: "grid-cols-[240px_minmax(0,1fr)]",
			)}
		>
			<a
				href="#main-content"
				className="sr-only rounded-md bg-raised px-4 py-2 text-sm focus:not-sr-only focus:absolute focus:inset-s-2 focus:top-2 focus:z-[100]"
			>
				<Trans>Skip to main content</Trans>
			</a>
			{breakpoint !== "mobile" && (breakpoint === "tablet" ? <Rail /> : <Sidebar />)}
			<main id="main-content" className={cn("min-w-0", fullScreenChat ? "flex min-h-0 flex-col" : "max-sm:pb-24")}>
				<GuestBanner />
				<VerifyEmailBanner />
				{children}
			</main>
			{tabs && <MobileTabs />}
			{!hideSupport && <SupportLauncher />}
		</div>
	);
}

function Sidebar() {
	const keys = keyHints(detectPlatform());
	const { items, trash } = useNavItems();
	const isCurrent = useIsCurrent({ coachApart: true });
	const openPalette = useCommandPaletteStore((state) => state.setOpen);
	const openDialog = useDialogStore((state) => state.openDialog);

	return (
		<aside
			aria-label={t`App navigation`}
			className="sticky top-0 flex h-svh flex-col gap-3 border-e border-line bg-surface p-3 [view-transition-name:app-nav]"
		>
			<Link to="/" className="flex h-9 items-center gap-2.5 px-1.5">
				<BrandIcon variant="icon" alt="" className="size-6 shrink-0" />
				<span className="text-sm font-semibold">PortoFit</span>
			</Link>

			<button
				type="button"
				aria-label={t`Search or run…`}
				aria-keyshortcuts={keys.paletteAria}
				onClick={() => openPalette(true)}
				className="flex h-[34px] items-center gap-1.5 rounded-lg border border-line bg-bg px-2 text-sm text-ink-3 transition-colors duration-quick hover:text-ink-2"
			>
				<Icon name="magnifying-glass" size={18} />
				<span className="min-w-0 flex-1 truncate text-start">
					<Trans>Search or run…</Trans>
				</span>
				{/* Sans, not mono: "Ctrl K" in mono pushed the label off its one line in the 240px sidebar. */}
				<Kbd className="font-sans">{keys.palette}</Kbd>
			</button>

			<nav aria-label={t`App`} className="grid gap-0.5">
				{items.map((item) => (
					<NavLink key={item.to} item={item} current={isCurrent(item.to)} />
				))}
			</nav>

			<div className="mt-auto grid gap-2">
				{trash && <NavLink item={trash} current={isCurrent(trash.to)} />}
				<Button
					aria-label={t`New document`}
					aria-keyshortcuts="N"
					className="h-9 justify-between"
					onClick={() => openDialog("document.new", undefined)}
				>
					<span className="flex items-center gap-1.5">
						<Icon name="plus" />
						<Trans>New document</Trans>
					</span>
					<Kbd className="bg-on-accent/15 text-on-accent">N</Kbd>
				</Button>
				<UserDropdownMenu>
					{({ session }) => (
						<button
							type="button"
							className="flex h-11 items-center gap-2.5 rounded-lg px-1.5 text-start transition-colors duration-quick hover:bg-hover"
						>
							<Avatar className="size-7">
								<AvatarImage src={session.user.image ?? undefined} />
								<AvatarFallback className="text-[11px]">{getInitials(session.user.name)}</AvatarFallback>
							</Avatar>
							<span className="grid min-w-0">
								<span className="truncate text-sm font-medium">{session.user.name}</span>
								<span className="text-xs text-ink-3">
									<Trans>Account</Trans>
								</span>
							</span>
						</button>
					)}
				</UserDropdownMenu>
			</div>
		</aside>
	);
}

function NavLink({ item, current }: { item: NavItem; current: boolean }) {
	return (
		<Link
			to={item.to}
			// Exact, so the router's own active state (which also sets aria-current) never disagrees with `current`.
			activeOptions={{ exact: true }}
			aria-current={current ? "page" : undefined}
			className={cn(
				"flex h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-sm transition-[background-color,color,scale] duration-quick ease-enter active:scale-[0.97]",
				current ? "bg-sunken font-medium text-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
			)}
		>
			<Icon name={item.icon} filled={current} />
			<span className="flex-1">{item.label}</span>
			{item.count !== undefined && <span className="font-mono text-xs text-ink-3">{item.count}</span>}
		</Link>
	);
}

/** Tablets: the same destinations as icons, with their names in tooltips. */
function Rail() {
	const { items, trash } = useNavItems();
	const isCurrent = useIsCurrent({ coachApart: true });
	const openPalette = useCommandPaletteStore((state) => state.setOpen);
	const openDialog = useDialogStore((state) => state.openDialog);

	return (
		<aside
			aria-label={t`App navigation`}
			className="sticky top-0 flex h-svh flex-col items-center gap-2 border-e border-line bg-surface py-3 [view-transition-name:app-nav]"
		>
			<Link to="/" aria-label="PortoFit" className="mb-1 grid size-8 place-items-center rounded-md">
				<BrandIcon variant="icon" alt="" className="size-6" />
			</Link>
			<RailTip label={t`Search`} icon="magnifying-glass">
				<button
					type="button"
					aria-label={t`Search or run…`}
					onClick={() => openPalette(true)}
					className="grid size-10 place-items-center rounded-lg text-ink-2 transition-[background-color,scale] duration-quick ease-enter hover:bg-hover active:scale-[0.97]"
				/>
			</RailTip>
			<nav aria-label={t`App`} className="grid gap-1">
				{items.map((item) => (
					<RailTip key={item.to} label={item.label} icon={item.icon} filled={isCurrent(item.to)}>
						<Link
							to={item.to}
							activeOptions={{ exact: true }}
							aria-label={item.label}
							aria-current={isCurrent(item.to) ? "page" : undefined}
							className={cn(
								"grid size-10 place-items-center rounded-lg transition-[background-color,color,scale] duration-quick ease-enter active:scale-[0.97]",
								isCurrent(item.to) ? "bg-sunken text-ink" : "text-ink-2 hover:bg-hover",
							)}
						/>
					</RailTip>
				))}
			</nav>
			<div className="mt-auto grid justify-items-center gap-2">
				{trash && (
					<RailTip label={trash.label} icon={trash.icon}>
						<Link
							to={trash.to}
							aria-label={t`Trash`}
							className="grid size-10 place-items-center rounded-lg text-ink-2 transition-[background-color,scale] duration-quick ease-enter hover:bg-hover active:scale-[0.97]"
						/>
					</RailTip>
				)}
				<RailTip label={t`New document`} icon="plus">
					<Button size="icon" aria-label={t`New document`} onClick={() => openDialog("document.new", undefined)} />
				</RailTip>
				<UserDropdownMenu>
					{({ session }) => (
						<button type="button" aria-label={t`Account`} className="rounded-full">
							<Avatar className="size-8">
								<AvatarImage src={session.user.image ?? undefined} />
								<AvatarFallback className="text-[11px]">{getInitials(session.user.name)}</AvatarFallback>
							</Avatar>
						</button>
					)}
				</UserDropdownMenu>
			</div>
		</aside>
	);
}

/** A rail button: its icon inside the given trigger, and its name in a tooltip. */
function RailTip({
	label,
	icon,
	filled = false,
	children,
}: {
	label: string;
	icon: IconName;
	filled?: boolean;
	children: React.ReactElement;
}) {
	return (
		<Tooltip>
			<TooltipTrigger render={children}>
				<Icon name={icon} filled={filled} />
			</TooltipTrigger>
			<TooltipContent side="right">{label}</TooltipContent>
		</Tooltip>
	);
}

/**
 * Phones: Documents · Applications · Prepare · Buy credits · Other, with the create action on the Documents page.
 * Buying is the shortest path on a phone; past orders (Transaksi) sit under Other.
 */
export function MobileTabs() {
	const isCurrent = useIsCurrent();
	const { data: session } = authClient.useSession();
	const isAdmin = ((session?.user as { role?: string | null } | undefined)?.role ?? "user") === "admin";
	const [moreOpen, setMoreOpen] = useState(false);
	const moreCurrent =
		isCurrent("/dashboard/akun") ||
		isCurrent("/dashboard/settings") ||
		isCurrent("/dashboard/jatah") ||
		isCurrent("/dashboard/transaksi") ||
		isCurrent("/admin");

	const tab = (icon: IconName, label: string, current: boolean) => (
		<>
			{current && <MobileTabIndicator />}
			<Icon name={icon} size={24} filled={current} />
			<span
				className={cn(
					"max-w-full truncate text-[11px] leading-tight",
					current ? "font-semibold text-ink" : "text-ink-2",
				)}
			>
				{label}
			</span>
		</>
	);

	return (
		<nav
			aria-label={t`App`}
			className="sticky bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] [view-transition-name:app-nav]"
		>
			<Link
				to="/dashboard"
				activeOptions={{ exact: true }}
				aria-current={isCurrent("/dashboard") ? "page" : undefined}
				viewTransition={false}
				className="relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 transition-[scale] duration-quick ease-enter active:scale-[0.97]"
			>
				{tab("file-text", t`Documents`, isCurrent("/dashboard"))}
			</Link>
			<Link
				to="/dashboard/applications"
				activeOptions={{ exact: true }}
				aria-current={isCurrent("/dashboard/applications") ? "page" : undefined}
				viewTransition={false}
				className="relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 transition-[scale] duration-quick ease-enter active:scale-[0.97]"
			>
				{tab("briefcase", t`Applications`, isCurrent("/dashboard/applications"))}
			</Link>
			<Link
				to="/dashboard/career"
				activeOptions={{ exact: true }}
				aria-current={isCurrent("/dashboard/career") ? "page" : undefined}
				viewTransition={false}
				className="relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 transition-[scale] duration-quick ease-enter active:scale-[0.97]"
			>
				{tab("compass", t`Prepare`, isCurrent("/dashboard/career"))}
			</Link>
			<Link
				to="/dashboard/beli-kredit"
				activeOptions={{ exact: true }}
				aria-current={isCurrent("/dashboard/beli-kredit") ? "page" : undefined}
				viewTransition={false}
				className="relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 transition-[scale] duration-quick ease-enter active:scale-[0.97]"
			>
				{tab("tag", t`Buy credits`, isCurrent("/dashboard/beli-kredit"))}
			</Link>
			{/* A real dialog: the trigger reports aria-expanded, focus moves into the menu and back, and Escape closes it.
			    Portalled, because inside the sticky tab bar's stacking context the floating Help button painted over the
			    menu. Both layers share Help's z-50 and come later in the document, so they cover it. */}
			<Dialog.Root open={moreOpen} onOpenChange={setMoreOpen}>
				<Dialog.Trigger
					aria-current={moreCurrent ? "page" : undefined}
					className="relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 transition-[scale] duration-quick ease-enter active:scale-[0.97]"
				>
					{tab("dots-three", t`Other`, moreCurrent)}
				</Dialog.Trigger>
				<Dialog.Portal>
					<Dialog.Backdrop className="fixed inset-0 z-50 bg-black/30" />
					<Dialog.Popup
						aria-label={t`Other`}
						className="fixed inset-x-3 bottom-[calc(56px+env(safe-area-inset-bottom))] z-50 rounded-xl border border-line bg-surface p-2 shadow-lg outline-none"
					>
						<Link
							to="/dashboard/jatah"
							onClick={() => setMoreOpen(false)}
							className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-ink hover:bg-sunken"
						>
							<Icon name="chart-line-up" size={20} />
							<Trans>AI allowance</Trans>
						</Link>
						<Link
							to="/dashboard/akun"
							onClick={() => setMoreOpen(false)}
							className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-ink hover:bg-sunken"
						>
							<Icon name="user-circle" size={20} />
							<Trans>Account</Trans>
						</Link>
						<Link
							to="/dashboard/transaksi"
							onClick={() => setMoreOpen(false)}
							className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-ink hover:bg-sunken"
						>
							<Icon name="list-numbers" size={20} />
							<Trans>Transactions</Trans>
						</Link>
						{isAdmin ? (
							<Link
								to="/admin"
								onClick={() => setMoreOpen(false)}
								className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-ink hover:bg-sunken"
							>
								<Icon name="key" size={20} />
								<Trans>Admin</Trans>
							</Link>
						) : null}
						{/* Screen readers on a phone have no Escape key; this gives them a way out. Sighted users tap outside. */}
						<Dialog.Close className="sr-only focus-visible:not-sr-only focus-visible:flex focus-visible:w-full focus-visible:rounded-lg focus-visible:px-3 focus-visible:py-3 focus-visible:text-sm focus-visible:text-ink">
							{t`Close menu`}
						</Dialog.Close>
					</Dialog.Popup>
				</Dialog.Portal>
			</Dialog.Root>
		</nav>
	);
}
