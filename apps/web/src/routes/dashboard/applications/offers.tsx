import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { createFileRoute, Link } from "@tanstack/react-router";
import "@/libs/zod-config";
import z from "zod";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { OffersPage } from "@/features/career/offers";
import { pageTitle } from "@/libs/seo";

export const Route = createFileRoute("/dashboard/applications/offers")({
	head: () => ({ meta: [pageTitle(t`Offers`)] }),
	validateSearch: z.object({
		a: z.string().min(1).optional().catch(undefined),
		b: z.string().min(1).optional().catch(undefined),
	}),
	component: RouteComponent,
});

function RouteComponent() {
	const { a, b } = Route.useSearch();
	return (
		<div className="mx-auto grid w-full max-w-[1180px] content-start gap-5 px-8 py-8 max-sm:px-4 max-sm:py-5 max-sm:pb-28">
			<header className="flex min-w-0 items-center justify-between gap-3">
				<div className="min-w-0">
					<h1 className="truncate font-display text-[26px] leading-8 font-medium sm:text-[30px] sm:leading-9">
						<Trans>Offers</Trans>
					</h1>
					<p className="mt-1 text-sm text-ink-2">
						<Trans>Put two offers side by side and compare pay, place and what you give up.</Trans>
					</p>
				</div>
				<Button variant="secondary" nativeButton={false} render={<Link to="/dashboard/applications" />}>
					<Icon name="arrow-left" />
					<Trans>Back</Trans>
				</Button>
			</header>
			<OffersPage a={a} b={b} />
		</div>
	);
}
