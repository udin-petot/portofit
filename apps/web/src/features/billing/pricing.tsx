import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@reactive-resume/ui/components/button";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { SUPPORT_WHATSAPP_URL } from "@reactive-resume/utils/support-faq";
import { formatRupiah } from "./config";
import { getPlanCopy, type PlanLike } from "./plan-copy";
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
		// The numbers are the loaded table's measured height (with the help line) on a phone and from sm up, 8 plans.
		return (
			<div className="min-h-[939px] sm:min-h-[661px]">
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

	const KINDS = ["application", "interview", "coach"] as const;
	const creditsOf = (plan: (typeof plans)[number], kind: string) =>
		plan.items.find((item) => item.kind === kind)?.credits ?? 0;

	const row = (plan: (typeof plans)[number]) => {
		const copy = getPlanCopy(plan as PlanLike, english);
		const featured = plan.code === "karier-lengkap";
		const contents = plan.items.map((item) => `${item.credits}× ${itemNoun(item.kind)}`).join(", ");

		return (
			<li
				key={plan.code}
				className={cn(
					"grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-line px-4 py-3.5",
					"sm:grid-cols-[minmax(0,1fr)_76px_88px_64px_104px_88px] sm:gap-y-0 sm:py-3",
					featured && "bg-accent-soft/50",
				)}
			>
				<div className="min-w-0 self-start max-sm:row-span-2 sm:self-auto">
					<p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-ink">
						{copy.name}
						{featured ? (
							<span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
								<Trans>Most popular</Trans>
							</span>
						) : null}
					</p>
					<p className="mt-0.5 text-[13px] leading-5 text-ink-2 sm:hidden">{contents}</p>
				</div>
				{KINDS.map((kind) => {
					const credits = creditsOf(plan, kind);
					return (
						<span
							key={kind}
							className={cn(
								"hidden text-center text-sm tabular-nums sm:block",
								credits ? "font-medium text-ink" : "text-ink-3",
							)}
						>
							{credits || "–"}
						</span>
					);
				})}
				<span className="row-start-1 text-right text-[15px] font-semibold text-ink tabular-nums max-sm:col-start-2 sm:row-auto">
					{formatRupiah(plan.priceIdr)}
				</span>
				<Button
					className="h-11 max-sm:col-start-2 max-sm:row-start-2 sm:h-9"
					variant={featured ? "primary" : "secondary"}
					aria-label={t`Buy ${copy.name}`}
					onClick={() => void buy(plan.code)}
					disabled={createOrder.isPending}
				>
					{t`Buy`}
				</Button>
			</li>
		);
	};

	const group = (title: ReactNode, list: typeof plans) =>
		list.length === 0 ? null : (
			<li>
				<p className="border-t border-line bg-sunken/60 px-4 py-2 text-xs font-medium text-ink-2">{title}</p>
				<ul>{list.map(row)}</ul>
			</li>
		);

	return (
		<section aria-label={t`Packages`}>
			<div className="overflow-hidden rounded-xl border border-line bg-surface">
				<div
					aria-hidden="true"
					className="hidden grid-cols-[minmax(0,1fr)_76px_88px_64px_104px_88px] gap-x-4 px-4 py-2.5 text-xs text-ink-3 sm:grid"
				>
					<span>
						<Trans>Package</Trans>
					</span>
					<span className="text-center">
						<Trans>Applications</Trans>
					</span>
					<span className="text-center">
						<Trans>Interviews</Trans>
					</span>
					<span className="text-center">Coach</span>
					<span className="text-right">
						<Trans>Price</Trans>
					</span>
					<span />
				</div>
				<ul className="-mt-px sm:mt-0">
					{group(<Trans>Career bundles</Trans>, bundles)}
					{group(<Trans>Starter packages</Trans>, packs)}
					{group(<Trans>Single credits</Trans>, singles)}
				</ul>
			</div>
			<p className="mt-3 text-[13px] leading-5 text-ink-3">
				<Trans>Pembayaran bermasalah atau kredit belum masuk?</Trans>{" "}
				<a
					href={SUPPORT_WHATSAPP_URL}
					target="_blank"
					rel="noreferrer"
					className="font-medium text-accent-text underline-offset-4 hover:underline"
				>
					{t`Chat with the admin on WhatsApp`}
				</a>
			</p>
		</section>
	);
}

/** Satu baris ajakan mencoba alur gratis, tanpa kotak: ia catatan, bukan pilihan paket. */
export function FreeNote({ signedIn }: { signedIn: boolean }) {
	const navigate = useNavigate();

	return (
		<p className="text-[13px] leading-5 text-ink-2">
			<Trans>Not sure yet?</Trans>{" "}
			<span className="text-ink-3">
				<Trans>Try the free flow first: unlimited ATS checks, unlimited resumes, and the weekly AI allowance.</Trans>
			</span>{" "}
			<Button
				variant="link"
				className="h-auto text-[13px]"
				onClick={() => void navigate({ to: signedIn ? "/dashboard" : "/auth/register" })}
			>
				{signedIn ? t`Open my documents` : t`Start free`}
			</Button>
		</p>
	);
}

/**
 * Cara bayar dan arti satu kredit, di bawah daftar paket. Tanpa kotak: ini bacaan pendukung,
 * bukan pilihan, jadi cukup judul kecil dan teks.
 *
 * Tanpa `gateway` (halaman prerender, atau daftar paket belum dimuat) langkahnya tidak ditampilkan:
 * jalur bayar baru diketahui dari server, dan menebak "manual" menjanjikan unggah bukti yang tidak ada.
 */
export function HowToPay({ gateway }: { gateway?: "manual" | "midtrans" | "paywuz" | undefined }) {
	const known = gateway !== undefined;
	const automatic = known && gateway !== "manual";

	return (
		<div className="grid gap-8 border-t border-line pt-6 md:grid-cols-2 md:gap-10">
			<section>
				<h2 className="text-sm font-semibold text-ink">
					<Trans>How to pay</Trans>
				</h2>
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
						<p className="mt-3 text-[13px] leading-5 text-ink-3">
							{automatic ? (
								<Trans>
									The QR is valid for 60 minutes. After that the order closes by itself and nothing is charged.
								</Trans>
							) : (
								<Trans>
									Admin is online 06.00–22.00 WIB. Payment proofs are checked by hand in that window. Anything sent
									after hours is checked the next morning.
								</Trans>
							)}
						</p>
					</>
				) : null}
			</section>

			<section>
				<h2 className="text-sm font-semibold text-ink">
					<Trans>What one credit covers</Trans>
				</h2>
				<dl className="mt-3 grid gap-2 text-[13px] leading-5">
					<div>
						<dt className="inline font-medium text-ink">{t`Application`}: </dt>
						<dd className="inline text-ink-2">{t`a tailored resume, a cover letter and a match score for one job.`}</dd>
					</div>
					<div>
						<dt className="inline font-medium text-ink">{t`Interview`}: </dt>
						<dd className="inline text-ink-2">{t`one practice session for one interview.`}</dd>
					</div>
					<div>
						<dt className="inline font-medium text-ink">Coach: </dt>
						<dd className="inline text-ink-2">{t`one message once this week's free messages are used.`}</dd>
					</div>
				</dl>
				<p className="mt-3 text-[13px] leading-5 text-ink-3">
					<Trans>Credits do not expire.</Trans>{" "}
					<a href="/dashboard/jatah" className="underline underline-offset-4 hover:text-accent-text">
						{t`See what is left of this week's AI allowance`}
					</a>
				</p>
				<p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-3">
					<a href="/syarat" className="underline underline-offset-4 hover:text-accent-text">
						{t`Terms of Service`}
					</a>
					<a href="/refund" className="underline underline-offset-4 hover:text-accent-text">
						{t`Refund Policy`}
					</a>
				</p>
			</section>
		</div>
	);
}

export function PricingBody({ signedIn, onOrder }: PricingPageProps) {
	// Sama query key dengan daftar paket, jadi tidak ada permintaan kedua: yang dibaca hanya jalur bayarnya.
	const plans = useQuery(orpc.billing.plans.queryOptions());
	const gateway = plans.data?.gateway;

	return (
		<div className="grid gap-6">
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
					<h1 className="text-4xl font-semibold tracking-tight text-ink">{t`Pay for each job you apply to`}</h1>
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
