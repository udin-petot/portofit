import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import z from "zod";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import "@/libs/zod-config";
import { formatRupiah } from "@/features/billing/config";
import { Countdown } from "@/features/billing/countdown";
import { ExampleResult } from "@/features/billing/example-result";
import { notifyOrderFailed } from "@/features/billing/order-error";
import { PaymentDialog } from "@/features/billing/payment-dialog";
import { getPlanCopy } from "@/features/billing/plan-copy";
import { FreeNote, HowToPay, PlanList } from "@/features/billing/pricing";
import { orpc } from "@/libs/orpc/client";
import { pageTitle } from "@/libs/seo";

export const Route = createFileRoute("/dashboard/beli-kredit")({
	head: () => ({ meta: [pageTitle(t`Buy credits`)] }),
	validateSearch: z.object({ plan: z.string().optional().catch(undefined) }),
	component: BuyCreditsPage,
});

type Balances = { application: number; interview: number; coach: number };

/** Saldo sebagai satu kalimat di bawah judul: cukup untuk tahu sisa kredit sebelum memilih paket. */
function BalanceLine({ data }: { data?: Balances | undefined }) {
	const value = (n: number | undefined) => <span className="font-semibold text-ink tabular-nums">{n ?? "–"}</span>;

	return (
		<p aria-label={t`Your balance`} className="mt-3 text-sm text-ink-2">
			<Trans>
				Balance: {value(data?.application)} application, {value(data?.interview)} interview, {value(data?.coach)} AI
				Assistant
			</Trans>
		</p>
	);
}

function BuyCreditsPage() {
	const navigate = useNavigate();
	const { i18n } = useLingui();
	const queryClient = useQueryClient();
	const search = Route.useSearch();
	const [orderId, setOrderId] = useState<string | null>(null);
	const balances = useQuery(orpc.billing.balances.queryOptions());
	const plans = useQuery(orpc.billing.plans.queryOptions());
	const gateway = plans.data?.gateway;
	const active = useQuery({ ...orpc.billing.activeOrder.queryOptions(), refetchInterval: 20_000 });
	const createOrder = useMutation(orpc.billing.createOrder.mutationOptions());
	const autoStarted = useRef(false);

	// Paket yang dipilih di halaman publik dibawa lewat login sebagai ?plan=. Buka pesanannya sekali.
	useEffect(() => {
		const planCode = search.plan;
		if (!planCode || autoStarted.current) return;
		autoStarted.current = true;
		void createOrder
			.mutateAsync({ planCode })
			.then((order) => {
				setOrderId(order.id);
			})
			.catch((error: unknown) => {
				notifyOrderFailed(error);
			})
			.finally(() => {
				void navigate({ to: "/dashboard/beli-kredit", search: {}, replace: true });
			});
	}, [search.plan, createOrder, navigate]);

	const pending = active.data?.order ?? null;
	const pendingPlan = pending
		? getPlanCopy(
				{ code: pending.planCode, name: pending.planName, description: null, kind: pending.kind },
				i18n.locale.startsWith("en"),
			)
		: null;

	const closePayment = () => {
		setOrderId(null);
		void queryClient.invalidateQueries({ queryKey: orpc.billing.activeOrder.key() });
		void queryClient.invalidateQueries({ queryKey: orpc.billing.balances.key() });
	};

	return (
		<div className="mx-auto w-full max-w-[1040px] px-6 pt-8 pb-28 md:pb-12">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h1 className="font-sans text-2xl font-semibold text-ink">
						<Trans>Buy credits</Trans>
					</h1>
					<p className="mt-1 text-sm text-ink-2">
						<Trans>One credit pays for one result. No subscription, and credits do not expire.</Trans>
					</p>
					<BalanceLine data={balances.data} />
				</div>
				<Button variant="secondary" className="h-10" onClick={() => void navigate({ to: "/dashboard/transaksi" })}>
					<Icon name="file-text" size={16} />
					<Trans>My orders</Trans>
				</Button>
			</div>

			<div className="mt-6 grid gap-6">
				{pending ? (
					<section
						aria-label={t`Order waiting for payment`}
						className="flex flex-col gap-3 rounded-xl border border-warn-soft bg-warn-soft/40 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
					>
						<p className="min-w-0 text-sm text-ink">
							<Trans>{pendingPlan?.name} is waiting for payment.</Trans>{" "}
							{pending.expiresAt ? (
								<span className="text-warn-text">
									<Trans>Ends in</Trans>{" "}
									<Countdown
										expiresAt={new Date(pending.expiresAt)}
										onExpire={() => void active.refetch()}
										className="font-medium text-warn-text"
									/>
								</span>
							) : null}
						</p>
						<div className="flex items-center justify-between gap-3 sm:flex-none sm:justify-end">
							<p className="text-sm font-semibold text-ink tabular-nums">{formatRupiah(pending.totalIdr)}</p>
							<Button className="h-11 sm:h-9" onClick={() => setOrderId(pending.id)}>
								<Trans>Continue payment</Trans>
							</Button>
						</div>
					</section>
				) : null}

				<PlanList signedIn onOrder={setOrderId} />
				<section aria-labelledby="example-result-title">
					<h2 id="example-result-title" className="text-base font-semibold text-ink">
						<Trans>Example of one application credit</Trans>
					</h2>
					<ExampleResult className="mt-3" />
				</section>
				<FreeNote signedIn />
				<HowToPay gateway={gateway} />
			</div>

			<PaymentDialog key={orderId ?? "none"} orderId={orderId} onClose={closePayment} onRestart={setOrderId} />
		</div>
	);
}
