import type { IconName } from "@reactive-resume/ui/components/icon";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useMatchRoute } from "@tanstack/react-router";
import { m } from "motion/react";
import { Icon } from "@reactive-resume/ui/components/icon";
import { cn } from "@reactive-resume/utils/style";
import { D2, EASE } from "@/libs/motion";
import { orpc } from "@/libs/orpc/client";

export const Route = createFileRoute("/dashboard/career")({
	component: CareerLayout,
});

type Place = {
	to:
		| "/dashboard/career"
		| "/dashboard/career/coach/{-$conversationId}"
		| "/dashboard/career/knowledge/facts"
		| "/dashboard/career/offers";
	match: string;
	icon: IconName;
	label: string;
	/** One line under the tabs: what this place is for, so a new user does not have to guess. */
	hint: string;
};

/** Career: Today, Coach, Knowledge and Offers under one header. The selected place's pill slides between them. */
function CareerLayout() {
	const matchRoute = useMatchRoute();
	const offers = useQuery(orpc.career.savedItems.queryOptions({ input: { kind: "offer" } }));
	const onOffers = Boolean(matchRoute({ to: "/dashboard/career/offers" }));
	const hasOffer = offers.data?.some((item) => item.data.kind === "offer") ?? false;
	const allPlaces: Place[] = [
		{
			to: "/dashboard/career",
			match: "/dashboard/career/",
			icon: "tray",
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
			to: "/dashboard/career/offers",
			match: "/dashboard/career/offers",
			icon: "scales",
			label: t`Offers`,
			hint: t`Put two offers side by side and compare pay, place and what you give up.`,
		},
	];
	const places = allPlaces.filter((place) => place.to !== "/dashboard/career/offers" || hasOffer || onOffers);
	const current = places.find((place) => matchRoute({ to: place.match, fuzzy: place.match !== "/dashboard/career/" }));

	return (
		<div className="flex min-h-svh flex-col gap-6 px-4 py-5 md:px-10 md:py-7">
			<header className="relative z-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 [view-transition-name:career-header]">
				<div className="grid min-w-0 gap-1">
					<h1 className="font-display text-[30px] leading-9 font-medium">
						<Trans>Career</Trans>
					</h1>
					<p className="text-sm text-ink-2">
						<Trans>Plan your search, keep your evidence in one place, and decide between offers.</Trans>
					</p>
				</div>
				<nav
					aria-label={t`Career`}
					className="-mx-4 flex max-w-[100vw] [scrollbar-width:none] overflow-x-auto px-4 md:mx-0 md:px-0"
				>
					<div className="flex min-w-0 shrink-0 gap-0.5 rounded-[9px] bg-sunken p-[3px]">
						{places.map((place) => {
							const selected = place === current;
							return (
								<Link
									key={place.to}
									to={place.to}
									aria-current={selected ? "page" : undefined}
									className={cn(
										"touch-target relative flex h-[30px] shrink-0 items-center gap-1.5 rounded-sm px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-quick",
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
									<Icon name={place.icon} size={18} className="relative" />
									<span className="relative">{place.label}</span>
								</Link>
							);
						})}
					</div>
				</nav>
				{current ? <p className="max-w-[46ch] text-xs leading-[18px] text-ink-2 md:text-end">{current.hint}</p> : null}
			</header>
			<Outlet />
		</div>
	);
}
