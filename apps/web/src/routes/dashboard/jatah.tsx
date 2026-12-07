import { t } from "@lingui/core/macro";
import { createFileRoute } from "@tanstack/react-router";
import { QuotaPage } from "@/features/quota/page";
import { pageTitle } from "@/libs/seo";

export const Route = createFileRoute("/dashboard/jatah")({
	head: () => ({ meta: [pageTitle(t`AI allowance`)] }),
	component: QuotaPage,
});
