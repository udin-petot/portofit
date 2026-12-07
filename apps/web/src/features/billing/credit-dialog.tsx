import { Trans, useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@reactive-resume/ui/components/collapsible";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@reactive-resume/ui/components/dialog";
import { Icon } from "@reactive-resume/ui/components/icon";
import { cn } from "@reactive-resume/utils/style";
import { closeCreditDialog, useCreditGate } from "@/features/billing/credit-gate";
import { ExampleResult } from "@/features/billing/example-result";
import { getPlanCopy } from "@/features/billing/plan-copy";
import { orpc } from "@/libs/orpc/client";

const rupiah = (amount: number) =>
	new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);

/**
 * Muncul saat aksi berbayar ditolak karena saldo kosong. Judulnya menyebut hasil yang didapat, bukan "habis",
 * karena pengguna baru membeli kalau tahu apa yang dibeli; satu langkah jelas, bukan pesan galat lewat.
 */
export function CreditDialog() {
	const current = useCreditGate();
	const plans = useQuery({ ...orpc.billing.plans.queryOptions(), enabled: current.open });
	const plan = plans.data?.plans.find((item) => item.kind === current.kind);
	const { i18n } = useLingui();
	// The stored name is the admin's label and may predate a rename; readers see the same copy as the pricing page.
	const planName = plan ? getPlanCopy(plan, i18n.locale.startsWith("en")).name : null;

	return (
		<Dialog open={current.open} onOpenChange={(open) => (open ? undefined : closeCreditDialog())}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{current.kind === "interview" ? (
							<Trans>Practise this interview with AI feedback</Trans>
						) : current.kind === "coach" ? (
							<Trans>Keep going with the AI Assistant</Trans>
						) : (
							<Trans>Get a tailored resume for this job</Trans>
						)}
					</DialogTitle>
					<DialogDescription>
						{current.kind === "interview" ? (
							<Trans>
								One interview package covers one practice session with AI feedback. Practising again for the same
								scheduled interview is free.
							</Trans>
						) : current.kind === "coach" ? (
							<Trans>
								The five free AI Assistant messages this week are used up. An AI Assistant package adds paid messages
								that do not expire.
							</Trans>
						) : (
							<Trans>
								One application credit prepares one set of application files: a tailored resume, a cover letter, and a
								match score.
							</Trans>
						)}
					</DialogDescription>
				</DialogHeader>

				{current.kind === "application" ? <ExampleToggle /> : null}

				<div className="rounded-lg bg-sunken px-3 py-2.5 text-[13px] leading-5 text-ink-2">
					<span>
						{plan ? (
							<>
								{planName} · {rupiah(plan.priceIdr)}
							</>
						) : (
							<Trans>Buy credits to continue.</Trans>
						)}
					</span>
				</div>

				<DialogFooter>
					<Button variant="secondary" onClick={closeCreditDialog}>
						<Trans>Not now</Trans>
					</Button>
					<Button onClick={() => window.location.assign("/dashboard/beli-kredit")}>
						{current.kind === "coach" ? <Trans>Buy AI Assistant messages</Trans> : <Trans>Buy credits</Trans>}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

/** The example result, folded so the paywall stays short on a phone. The popup unmounts on close, so it folds again. */
function ExampleToggle() {
	const [open, setOpen] = useState(false);

	return (
		<Collapsible open={open} onOpenChange={setOpen}>
			<CollapsibleTrigger className="-my-1 flex h-9 items-center gap-1 text-[13px] font-medium text-accent-text pointer-coarse:h-11">
				{open ? <Trans>Hide the example</Trans> : <Trans>See an example</Trans>}
				<Icon
					name="caret-down"
					size={16}
					className={cn("transition-transform duration-standard ease-enter", open && "rotate-180")}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent>
				<ExampleResult compact className="mt-1" />
			</CollapsibleContent>
		</Collapsible>
	);
}
