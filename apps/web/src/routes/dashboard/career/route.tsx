import type { IconName } from "@reactive-resume/ui/components/icon";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { createFileRoute, Link, Outlet, useMatchRoute } from "@tanstack/react-router";
import { m } from "motion/react";
import { Icon } from "@reactive-resume/ui/components/icon";
import { cn } from "@reactive-resume/utils/style";
import { D2, EASE } from "@/libs/motion";
import { pageTitle } from "@/libs/seo";

export const Route = createFileRoute("/dashboard/career")({
	head: () => ({ meta: [pageTitle(t`Prepare`)] }),
	component: CareerLayout,
});

type Place = {
	to:
		| "/dashboard/career"
		| "/dashboard/career/asisten/{-$conversationId}"
		| "/dashboard/career/knowledge/facts"
		| "/dashboard/career/bank";
	match: string;
	icon: IconName;
	label: string;
	/** One line under the tabs: what this place is for. Overview has none: its subtitle and cards already say it. */
	hint?: string;
};

/** Prepare (the career routes): Overview, AI Assistant, Career Profile and Question bank under one header. The selected place's pill slides between them. */
function CareerLayout() {
	const matchRoute = useMatchRoute();
	const places: Place[] = [
		{
			to: "/dashboard/career",
			match: "/dashboard/career/",
			icon: "squares-four",
			label: t`Overview`,
		},
		{
			to: "/dashboard/career/asisten/{-$conversationId}",
			match: "/dashboard/career/asisten",
			icon: "sparkle",
			label: t`AI Assistant`,
			hint: t`Ask about your search, a document, or an interview you have coming up.`,
		},
		{
			to: "/dashboard/career/knowledge/facts",
			match: "/dashboard/career/knowledge",
			icon: "books",
			label: t`Career Profile`,
			hint: t`Your experience, stories and work preferences. The AI assistant and interview practice use them.`,
		},
		{
			to: "/dashboard/career/bank",
			match: "/dashboard/career/bank",
			icon: "question",
			// No hint: the bank page itself says what the questions are and where AI feedback lives.
			label: t`Question bank`,
		},
	];
	const current = places.find((place) => matchRoute({ to: place.match, fuzzy: place.match !== "/dashboard/career/" }));
	// The AI Assistant has its own sidebar item, so its pages are titled AI Assistant. On phones its chat takes the
	// screen: this header steps aside and the chat's own bar leads back to Prepare.
	const coach = current?.match === "/dashboard/career/asisten";

	return (
		<div
			className={cn(
				"flex min-h-svh flex-col gap-6 px-4 py-5 md:px-10 md:py-7",
				coach && "max-sm:min-h-0 max-sm:flex-1 max-sm:gap-0 max-sm:p-0",
			)}
		>
			<header
				className={cn(
					"relative z-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 [view-transition-name:career-header]",
					coach && "max-sm:hidden",
				)}
			>
				<div className="grid min-w-0 gap-1">
					<h1 className="font-display text-[30px] leading-9 font-medium">
						{coach ? <Trans>AI Assistant</Trans> : <Trans>Prepare</Trans>}
						{/* The tabs show the place; the h1 names it too, so each page is told apart by its heading (D-08). */}
						{current && !coach && current.match !== "/dashboard/career/" ? (
							<span className="sr-only">: {current.label}</span>
						) : null}
					</h1>
					<p className="text-sm text-ink-2">
						{coach ? current.hint : <Trans>Practise for interviews and keep your experience in one place.</Trans>}
					</p>
				</div>
				<nav
					aria-label={t`Prepare`}
					className="-mx-4 flex max-w-[100vw] [scrollbar-width:none] overflow-x-auto px-4 md:mx-0 md:px-0"
				>
					<div className="flex min-w-0 shrink-0 gap-0.5 rounded-[9px] bg-sunken p-[3px]">
						{places.map((place) => {
							const selected = place === current;
							return (
								<Link
									key={place.to}
									to={place.to}
									// Exact, so the router's own active state (which also sets aria-current) never marks Overview on every page.
									activeOptions={{ exact: true }}
									aria-current={selected ? "page" : undefined}
									className={cn(
										"touch-target relative flex h-[30px] shrink-0 items-center gap-1.5 rounded-sm px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-quick max-sm:px-2.5",
										selected ? "text-ink" : "text-ink-2 hover:text-ink",
									)}
								>
									{selected && (
										<m.span
											layoutId="career-place"
											transition={{ duration: D2, ease: EASE }}
											className="absolute inset-0 rounded-sm bg-raised shadow-e1"
										/>
									)}
									<Icon name={place.icon} size={18} className="relative max-sm:hidden" />
									<span className="relative">{place.label}</span>
								</Link>
							);
						})}
					</div>
				</nav>
				{current?.hint && !coach ? (
					<p className="max-w-[46ch] text-xs leading-[18px] text-ink-2 md:ml-auto md:text-end">{current.hint}</p>
				) : null}
			</header>
			<Outlet />
		</div>
	);
}
