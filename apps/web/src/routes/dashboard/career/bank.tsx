import { t } from "@lingui/core/macro";
import { createFileRoute } from "@tanstack/react-router";
import { BankPage } from "@/features/career/bank";
import { pageTitle } from "@/libs/seo";

export const Route = createFileRoute("/dashboard/career/bank")({
	head: () => ({ meta: [pageTitle(t`Question bank`)] }),
	component: BankPage,
});
