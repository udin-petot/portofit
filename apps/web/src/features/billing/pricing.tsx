import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { toast } from "@reactive-resume/ui/components/toast";
import { SUPPORT_WHATSAPP_URL } from "@reactive-resume/utils/support-faq";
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

	const buy = async (planCode: string) => {
		if (!signedIn) {
			// Bawa paket yang dipilih melewati login, supaya tidak perlu memilih ulang.
			await navigate({
				to: "/auth/login",
				search: { callbackURL: `/harga?plan=${encodeURIComponent(planCode)}` },
			});
			return;
		}
		try {
			const order = await createOrder.mutateAsync({ planCode });
			// Halaman yang punya popup membuka pesanan di tempat; halaman publik tetap pindah halaman.
			if (onOrder) {
				onOrder(order.id);
				return;
			}
			await navigate({ to: "/dashboard/transaksi", search: { order: order.id } });
		} catch {
			toast.add({ type: "error", description: t`Could not start the order. Try again.` });
		}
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
							<span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-on-accent">
								<Trans>Most popular</Trans>
							</span>
						) : null}
						{savings !== null ? (
							<span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text">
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
					onClick={() => void buy(plan.code)}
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

			<p className="text-xs leading-5 text-ink-3">
				<Trans>Pembayaran bermasalah atau kredit belum masuk?</Trans>{" "}
				<a
					href={SUPPORT_WHATSAPP_URL}
					target="_blank"
					rel="noreferrer"
					className="font-medium text-accent-text underline-offset-4 hover:underline"
				>
					Chat admin di WhatsApp
				</a>
				{" · "}
				<a href="/bantuan" className="font-medium text-accent-text underline-offset-4 hover:underline">
					Baca bantuan
				</a>
			</p>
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
				className="h-10 shrink-0"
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
 *
 * Tanpa `gateway` (halaman prerender, atau daftar paket belum dimuat) langkahnya tidak ditampilkan:
 * jalur bayar baru diketahui dari server, dan menebak "manual" menjanjikan unggah bukti yang tidak ada.
 */
export function HowToPay({
	gateway,
	collapsible = false,
}: {
	gateway?: "manual" | "midtrans" | "paywuz" | undefined;
	collapsible?: boolean;
}) {
	const narrow = useNarrowScreen();
	const known = gateway !== undefined;
	const automatic = known && gateway !== "manual";

	const body = (
		<>
			{known ? (
				<>
					<ol className="mt-3 grid gap-2 text-[13px] leading-5 text-ink-2">
						{automatic ? (
							<>
								<li>{t`1. Pilih paket. Jendela pembayaran langsung terbuka dengan QRIS khusus pesanan ini.`}</li>
								<li>{t`2. Pindai dengan aplikasi bank atau e-wallet apa pun, lalu bayar persis nominal yang tertera.`}</li>
								<li>{t`3. Kredit masuk otomatis setelah pembayaran diterima. Tidak ada bukti yang perlu diunggah.`}</li>
							</>
						) : (
							<>
								<li>{t`1. Choose a package. The order opens straight away in a payment window.`}</li>
								<li>{t`2. Scan the QRIS and pay the exact amount down to the last three digits.`}</li>
								<li>{t`3. Upload the proof in the same window. Credits land once an admin checks it, 06.00–22.00 WIB.`}</li>
							</>
						)}
					</ol>
					{automatic ? (
						<p className="mt-3 rounded-lg border border-line bg-sunken px-3 py-2.5 text-[12px] leading-5 text-ink-2">
							<Trans>
								The QR is valid for 60 minutes. After that the order closes by itself and nothing is charged.
							</Trans>
						</p>
					) : (
						<p className="mt-3 rounded-lg border border-line bg-sunken px-3 py-2.5 text-[12px] leading-5 text-ink-2">
							<Trans>
								Admin is online 06.00–22.00 WIB. Payment proofs are checked by hand in that window. Anything sent after
								hours is checked the next morning.
							</Trans>
						</p>
					)}
				</>
			) : null}
			<p className="mt-3 text-[11.5px] leading-5 text-ink-3">
				{t`One application credit covers one Prepare this application: a tailored resume, a cover letter and a match score for one job. One interview credit covers one practice session for one interview. One Coach credit covers one message once this week's free messages are used. Credits do not expire.`}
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
					{!known ? (
						<Trans>How to pay</Trans>
					) : automatic ? (
						<Trans>Cara bayar: pindai QRIS, kredit masuk otomatis</Trans>
					) : (
						<Trans>How to pay: scan, upload the proof, then an admin checks it</Trans>
					)}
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
	// Sama query key dengan daftar paket, jadi tidak ada permintaan kedua: yang dibaca hanya jalur bayarnya.
	const plans = useQuery(orpc.billing.plans.queryOptions());
	const gateway = plans.data?.gateway;

	return (
		<div className="grid gap-4">
			<PlanList signedIn={signedIn} onOrder={onOrder} />
			<FreeNote signedIn={signedIn} />
			<HowToPay gateway={gateway} />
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
					<h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">{t`Pay for each job you apply to`}</h1>
					<p className="mt-4 text-base leading-relaxed text-ink-2">
						{t`One application credit gets you a resume and cover letter tailored to one job, with a match score. Interview practice and Coach messages are paid the same way. Start free, no subscription, no promise of passing a selection.`}
					</p>
				</header>
				<div className="mt-10">
					<PricingBody signedIn={signedIn} />
				</div>
			</div>
		</main>
	);
}
