import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import { Dialog, DialogContent, DialogTitle } from "@reactive-resume/ui/components/dialog";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Input } from "@reactive-resume/ui/components/input";
import { toast } from "@reactive-resume/ui/components/toast";
import { formatRupiah } from "./config";
import { getPlanCopy, type PlanLike } from "./plan-copy";
import { useNarrowScreen } from "./use-narrow-screen";
import { orpc } from "@/libs/orpc/client";

type PricingPageProps = { signedIn: boolean; onOrder?: ((orderId: string) => void) | undefined };

/**
 * Daftar paket sebagai baris, bukan kartu besar. Dua paket saja tidak butuh dua kotak,
 * dan baris mengikuti irama blok lain di halaman ini.
 */
// Resolved while rendering, not at module load: the prerender bundle imports this file before any locale is active.
const itemNoun = (kind: string) => {
	const nouns: Record<string, string> = {
		application: t`application`,
		interview: t`interview session`,
		coach: t`Coach message`,
	};

	return nouns[kind] ?? kind;
};

export function PlanList({ signedIn, onOrder }: PricingPageProps) {
	const navigate = useNavigate();
	const { i18n } = useLingui();
	const english = i18n.locale.startsWith("en");
	const { data, isLoading, isError, refetch } = useQuery(orpc.billing.plans.queryOptions());
	const createOrder = useMutation(orpc.billing.createOrder.mutationOptions());
	const queryClient = useQueryClient();
	// Paywuz mewajibkan nama dan nomor HP pembeli. Nomor HP cukup sekali: sesudah tersimpan di akun,
	// pembelian berikutnya langsung jalan tanpa dialog.
	const balances = useQuery({ ...orpc.billing.buyer.queryOptions(), enabled: signedIn });
	const savedPhone = balances.data?.phone ?? null;
	const [buyerFor, setBuyerFor] = useState<string | null>(null);
	const [buyerName, setBuyerName] = useState("");
	const [buyerPhone, setBuyerPhone] = useState("");
	const gateway = data?.gateway ?? "manual";

	const buy = async (planCode: string, buyer?: { name: string; phone: string }) => {
		if (!signedIn) {
			// Bawa paket yang dipilih melewati login, supaya tidak perlu memilih ulang.
			await navigate({
				to: "/auth/login",
				search: { callbackURL: `/harga?plan=${encodeURIComponent(planCode)}` },
			});
			return;
		}
		try {
			const order = await createOrder.mutateAsync({
				planCode,
				...(buyer ? { buyerName: buyer.name, buyerPhone: buyer.phone } : {}),
			});
			// Halaman yang punya popup membuka pesanan di tempat; halaman publik tetap pindah halaman.
			if (onOrder) {
				onOrder(order.id);
				return;
			}
			await navigate({ to: "/dashboard/transaksi", search: { order: order.id } });
			if (buyer) void queryClient.invalidateQueries({ queryKey: orpc.billing.buyer.queryKey() });
		} catch {
			toast.add({ type: "error", description: t`Could not start the order. Try again.` });
		}
	};

	const startBuy = (planCode: string) => {
		if (!signedIn) {
			void buy(planCode);
			return;
		}
		// Nomor HP sudah tersimpan → tidak perlu bertanya lagi.
		if (gateway === "paywuz" && !savedPhone) {
			setBuyerName((current) => current || balances.data?.name || "");
			setBuyerFor(planCode);
			return;
		}
		void buy(planCode);
	};

	const submitBuyer = async () => {
		if (!buyerFor) return;
		await buy(buyerFor, { name: buyerName.trim(), phone: buyerPhone.trim() });
		setBuyerFor(null);
	};

	if (isLoading) {
		// The grid below replaces this line in place, so its height is reserved here: without it the payment
		// instructions and the FAQ jump ~1,400px down on a phone and Lighthouse counts that shift (0.35 CLS).
		// The numbers are the loaded grid's measured height at each breakpoint, widest layout last.
		return (
			<div className="min-h-[1487px] sm:min-h-[1340px] xl:min-h-[860px]">
				<div className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-3">{t`Loading packages…`}</div>
			</div>
		);
	}

	if (isError) {
		return (
			<div role="alert" className="rounded-xl border border-line bg-surface p-6">
				<p className="text-sm font-medium text-ink">
					<Trans>Packages couldn't be loaded.</Trans>
				</p>
				<p className="mt-1 text-sm text-ink-2">
					<Trans>Check your connection, then try again.</Trans>
				</p>
				<button
					type="button"
					className="mt-3 text-sm text-ink underline underline-offset-4"
					onClick={() => void refetch()}
				>
					<Trans>Try again</Trans>
				</button>
			</div>
		);
	}

	const plans = data?.plans ?? [];
	const singles = plans.filter((plan) => plan.code === "lamaran" || plan.code === "wawancara");
	const bundles = plans.filter((plan) => plan.kind === "bundle");
	const packs = plans.filter((plan) => !singles.includes(plan) && plan.kind !== "bundle");

	const card = (plan: (typeof plans)[number]) => {
		const copy = getPlanCopy(plan as PlanLike, english);
		const compare = plan.compareAtIdr ?? 0;
		const savings = compare > plan.priceIdr ? Math.round(((compare - plan.priceIdr) / compare) * 100) : null;
		const featured = plan.code === "karier-lengkap";

		return (
			<article
				key={plan.code}
				className={
					featured
						? "relative flex flex-col gap-3 rounded-xl border border-accent bg-surface p-4"
						: "relative flex flex-col gap-3 rounded-xl border border-line bg-surface p-4"
				}
			>
				<div className="flex items-start justify-between gap-2">
					<h2 className="text-[15px] font-semibold text-ink">{copy.name}</h2>
					<div className="flex shrink-0 flex-col items-end gap-1">
						{featured ? (
							<span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-on-accent">
								<Trans>Most popular</Trans>
							</span>
						) : null}
						{savings !== null ? (
							<span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-text">
								<Trans>Save {savings}%</Trans>
							</span>
						) : null}
					</div>
				</div>

				<div className="flex items-baseline gap-2">
					<span className="text-2xl font-semibold text-ink tabular-nums">{formatRupiah(plan.priceIdr)}</span>
					{savings !== null ? (
						<span className="text-xs text-ink-3 tabular-nums line-through">{formatRupiah(compare)}</span>
					) : null}
				</div>

				<ul className="grid gap-1.5 text-[13px] leading-5 text-ink-2">
					{plan.items.map((item) => (
						<li key={item.kind} className="flex items-start gap-2">
							<span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent-text" />
							<span>
								{item.credits}× {itemNoun(item.kind)}
							</span>
						</li>
					))}
				</ul>

				<p className="line-clamp-3 text-[13px] leading-snug text-ink-3">{copy.description}</p>

				<Button
					className="mt-auto h-11 w-full sm:h-9"
					variant={featured ? "primary" : "secondary"}
					onClick={() => startBuy(plan.code)}
					disabled={createOrder.isPending}
				>
					{createOrder.isPending ? t`Menyiapkan…` : t`Buy`}
				</Button>
			</article>
		);
	};

	const group = (title: ReactNode, list: typeof plans, description?: string) =>
		list.length === 0 ? null : (
			<section className="grid gap-2">
				<div>
					<h2 className="text-sm font-semibold text-ink">{title}</h2>
					{description ? <p className="mt-0.5 text-xs text-ink-3">{description}</p> : null}
				</div>
				<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.map(card)}</div>
			</section>
		);

	return (
		<>
			<div className="grid gap-6">
				{group(<Trans>Starter packages</Trans>, packs, t`One feature, enough for a few tries.`)}
				{group(<Trans>Career bundles</Trans>, bundles, t`Everything for one job hunt, at a lower price.`)}
				{group(<Trans>Single credits</Trans>, singles, t`Buy only what you need right now.`)}
			</div>

			<Dialog open={buyerFor !== null} onOpenChange={(open) => (open ? undefined : setBuyerFor(null))}>
				<DialogContent className="sm:max-w-md">
					<DialogTitle>
						<Trans>Data pembeli</Trans>
					</DialogTitle>
					<p className="mt-1 text-sm text-ink-3">
						<Trans>
							The QRIS provider asks for the buyer's name and phone on every payment. We save them to your account once,
							so you won't be asked again.
						</Trans>
					</p>
					<form
						className="mt-4 grid gap-3"
						onSubmit={(event) => {
							event.preventDefault();
							void submitBuyer();
						}}
					>
						<label className="grid gap-1.5 text-sm" htmlFor="buyer-name">
							<span className="text-ink-2">
								<Trans>Nama lengkap</Trans>
							</span>
							<Input
								id="buyer-name"
								value={buyerName}
								onChange={(event) => setBuyerName(event.target.value)}
								autoComplete="name"
								required
								minLength={2}
								maxLength={100}
							/>
						</label>
						<label className="grid gap-1.5 text-sm" htmlFor="buyer-phone">
							<span className="text-ink-2">
								<Trans>Nomor HP</Trans>
							</span>
							<Input
								id="buyer-phone"
								value={buyerPhone}
								onChange={(event) => setBuyerPhone(event.target.value)}
								inputMode="tel"
								autoComplete="tel"
								placeholder="08xxxxxxxxxx"
								required
								pattern="(?:08[0-9]{7,12}|62[0-9]{8,13}|\+62[0-9]{8,13})"
							/>
						</label>
						<Button type="submit" className="mt-1 h-11 w-full" disabled={createOrder.isPending}>
							{createOrder.isPending ? <Trans>Menyiapkan…</Trans> : <Trans>Lanjut ke pembayaran</Trans>}
						</Button>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}

/** Satu baris ajakan mencoba alur gratis, bukan kartu setinggi isi. */
export function FreeNote({ signedIn }: { signedIn: boolean }) {
	const navigate = useNavigate();

	return (
		<div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-dashed border-line px-4 py-3 sm:h-14 sm:py-0">
			<p className="text-[13px] leading-5 text-ink-2">
				<Trans>Not sure yet?</Trans>{" "}
				<span className="text-ink-3">
					<Trans>Try the free flow first: unlimited ATS checks, unlimited resumes, and the weekly AI allowance.</Trans>
				</span>
			</p>
			<Button
				variant="ghost"
				size="sm"
				className="shrink-0"
				onClick={() => void navigate({ to: signedIn ? "/dashboard" : "/auth/register" })}
			>
				{signedIn ? t`Open my documents` : t`Start free`}
			</Button>
		</div>
	);
}

/**
 * Cara bayar. Di ponsel ia informasi pendukung yang bisa dilipat, di desktop selalu terbuka
 * karena kolom kanan memang tempat membaca.
 */
export function HowToPay({ collapsible = false }: { collapsible?: boolean }) {
	const narrow = useNarrowScreen();

	const body = (
		<>
			<ol className="mt-3 grid gap-2 text-[13px] leading-5 text-ink-2">
				<li>{t`1. Choose a package. The order opens straight away in a payment window.`}</li>
				<li>{t`2. Scan the QRIS and pay the exact amount down to the last three digits.`}</li>
				<li>{t`3. Upload the proof in the same window. Credits land once an admin checks it, 06.00–22.00 WIB.`}</li>
			</ol>
			<p className="mt-3 rounded-lg border border-line bg-sunken px-3 py-2.5 text-[12px] leading-5 text-ink-2">
				<Trans>
					Admin is online 06.00–22.00 WIB. Payment proofs are checked by hand in that window. Anything sent after hours
					is checked the next morning.
				</Trans>
			</p>
			<p className="mt-3 text-[11.5px] leading-5 text-ink-3">
				{t`One application credit covers one Prepare this application: a tailored resume, a cover letter and a match score for one job. One interview credit covers one practice session for one interview. Credits do not expire.`}
			</p>
			<p className="mt-2 text-[11.5px] text-ink-3">
				<a href="/dashboard/jatah" className="underline underline-offset-4 hover:text-accent-text">
					{t`See what is left of this week's AI allowance`}
				</a>
			</p>
			<p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-3">
				<a href="/syarat" className="underline underline-offset-4 hover:text-accent-text">
					{t`Terms of Service`}
				</a>
				<a href="/refund" className="underline underline-offset-4 hover:text-accent-text">
					{t`Refund Policy`}
				</a>
			</p>
		</>
	);

	if (collapsible && narrow) {
		return (
			<details className="rounded-xl border border-line bg-surface">
				<summary className="flex h-11 cursor-pointer list-none items-center justify-between px-4 text-[13px] font-medium text-ink">
					<Trans>How to pay: scan, upload the proof, then an admin checks it</Trans>
					<Icon name="caret-down" size={14} className="text-ink-3" />
				</summary>
				<div className="px-4 pb-4">{body}</div>
			</details>
		);
	}

	return (
		<section className="rounded-xl border border-line bg-surface p-4">
			<h2 className="text-sm font-semibold text-ink">
				<Trans>How to pay</Trans>
			</h2>
			{body}
		</section>
	);
}

export function PricingBody({ signedIn, onOrder }: PricingPageProps) {
	return (
		<div className="grid gap-4">
			<PlanList signedIn={signedIn} onOrder={onOrder} />
			<FreeNote signedIn={signedIn} />
			<HowToPay />
		</div>
	);
}

/** The public page: the same plans under a marketing header, for someone who has not signed in yet. */
export function PricingPage({ signedIn }: { signedIn: boolean }) {
	return (
		<main id="main-content" className="min-h-svh bg-bg pt-24 pb-20">
			<div className="mx-auto w-full max-w-5xl px-5">
				<header className="max-w-2xl">
					<p className="font-mono text-xs tracking-widest text-ink-3 uppercase">{t`Pricing`}</p>
					<h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">{t`Pay only for what you use`}</h1>
					<p className="mt-4 text-base leading-relaxed text-ink-2">
						{t`Start free to see whether software can read your resume. If you need a resume tailored to one job or interview practice, pay per document. No subscription, no promise of passing a selection.`}
					</p>
				</header>
				<div className="mt-10">
					<PricingBody signedIn={signedIn} />
				</div>
			</div>
		</main>
	);
}
