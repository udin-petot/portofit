import type { IconName } from "@reactive-resume/ui/components/icon";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { createFileRoute, Link, Outlet, useMatchRoute } from "@tanstack/react-router";
import { m } from "motion/react";
import { Icon } from "@reactive-resume/ui/components/icon";
import { cn } from "@reactive-resume/utils/style";
import { D2, EASE } from "@/libs/motion";

export const Route = createFileRoute("/dashboard/career")({
	component: CareerLayout,
});

type Place = {
	to:
		| "/dashboard/career"
		| "/dashboard/career/coach/{-$conversationId}"
		| "/dashboard/career/knowledge/facts"
		| "/dashboard/career/bank";
	match: string;
	icon: IconName;
	label: string;
	/** One line under the tabs: what this place is for, so a new user does not have to guess. */
	hint: string;
};

/** Prepare (the career routes): Overview, Coach, Career Profile and Question bank under one header. The selected place's pill slides between them. */
function CareerLayout() {
	const matchRoute = useMatchRoute();
	const places: Place[] = [
		{
			to: "/dashboard/career",
			match: "/dashboard/career/",
			icon: "squares-four",
			label: t`Overview`,
			hint: t`Where to start, your next interview, and the interview question bank.`,
		},
		{
			to: "/dashboard/career/coach/{-$conversationId}",
			match: "/dashboard/career/coach",
			icon: "sparkle",
			label: t`Coach`,
			hint: t`Ask about your search, a document, or an interview you have coming up.`,
		},
		{
			to: "/dashboard/career/knowledge/facts",
			match: "/dashboard/career/knowledge",
			icon: "books",
			label: t`Career Profile`,
			hint: t`Your experience, stories and work preferences. The coach and interview practice use them.`,
		},
		{
			to: "/dashboard/career/bank",
			match: "/dashboard/career/bank",
			icon: "question",
			label: t`Question bank`,
			hint: t`Interview questions with what is scored. Practise with AI feedback inside an application.`,
		},
	];
	const current = places.find((place) => matchRoute({ to: place.match, fuzzy: place.match !== "/dashboard/career/" }));
	// Coach has its own sidebar item, so its pages are titled Coach; the pills still lead there on phones.
	const coach = current?.match === "/dashboard/career/coach";

	return (
		<div className="flex min-h-svh flex-col gap-6 px-4 py-5 md:px-10 md:py-7">
			<header className="relative z-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 [view-transition-name:career-header]">
				<div className="grid min-w-0 gap-1">
					<h1 className="font-display text-[30px] leading-9 font-medium">
						{coach ? <Trans>Coach</Trans> : <Trans>Prepare</Trans>}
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
				{current && !coach ? (
					<p className="max-w-[46ch] text-xs leading-[18px] text-ink-2 md:ml-auto md:text-end">{current.hint}</p>
				) : null}
			</header>
			<Outlet />
		</div>
	);
}
