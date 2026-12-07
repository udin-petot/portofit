import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { createFileRoute, Link } from "@tanstack/react-router";
import "@/libs/zod-config";
import z from "zod";
import { buttonVariants } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { StartPage } from "@/features/applications/start/start-page";
import { pageTitle } from "@/libs/seo";

export const Route = createFileRoute("/dashboard/applications/start")({
	head: () => ({ meta: [pageTitle(t`Applications`)] }),
	validateSearch: z.object({ id: z.string().min(1).optional().catch(undefined) }),
	component: RouteComponent,
});

function RouteComponent() {
	const { id } = Route.useSearch();
	const navigate = Route.useNavigate();
	return (
		<div className="mx-auto grid w-full max-w-[720px] content-start gap-5 px-8 py-8 max-sm:px-4 max-sm:py-5 max-sm:pb-28">
			<header className="flex min-w-0 items-start justify-between gap-3">
				<div className="min-w-0">
					<h1 className="font-display text-[26px] leading-8 font-medium sm:text-[30px] sm:leading-9">
						<Trans>Start an application</Trans>
					</h1>
					<p className="mt-1 text-sm text-ink-2">
						<Trans>See your match for free, then tailor your resume for one credit.</Trans>
					</p>
				</div>
				<Link
					to="/dashboard/applications"
					activeOptions={{ exact: true }}
					className={buttonVariants({ variant: "secondary" })}
				>
					<Icon name="arrow-left" />
					<Trans>Back</Trans>
				</Link>
			</header>
			<StartPage applicationId={id} onChoose={(next) => void navigate({ search: { id: next }, replace: true })} />
		</div>
	);
}
