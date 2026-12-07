import { t } from "@lingui/core/macro";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageTitle } from "@/libs/seo";

/** The admin console moved to its own page. Keep the old address working for bookmarks. */
export const Route = createFileRoute("/dashboard/admin")({
	head: () => ({ meta: [pageTitle(t`Admin`)] }),
	beforeLoad: () => {
		throw redirect({ to: "/admin", replace: true });
	},
});
