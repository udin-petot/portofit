import { t } from "@lingui/core/macro";
import { createFileRoute } from "@tanstack/react-router";
import "@/libs/zod-config";
import z from "zod";
import { TransactionsPage } from "@/features/billing/transactions";
import { pageTitle } from "@/libs/seo";

export const Route = createFileRoute("/dashboard/transaksi")({
	head: () => ({ meta: [pageTitle(t`Transactions`)] }),
	component: RouteComponent,
	validateSearch: z.object({ order: z.string().optional().catch(undefined) }),
});

function RouteComponent() {
	const { order } = Route.useSearch();

	return <TransactionsPage selectedOrderId={order} />;
}
