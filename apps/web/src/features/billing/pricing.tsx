import { plural, t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { cn } from "@reactive-resume/utils/style";
import { SUPPORT_WHATSAPP_URL } from "@reactive-resume/utils/support-faq";
import { formatRupiah } from "./config";
import { notifyOrderFailed } from "./order-error";
import { getPlanCopy, type PlanLike } from "./plan-copy";
import { referencePriceIdr } from "./unit-price";
import { orpc } from "@/libs/orpc/client";

type PricingPageProps = { signedIn: boolean; onOrder?: ((orderId: string) => void) | undefined };

/**
 * Daftar paket sebagai baris, bukan kartu besar. Dua paket saja tidak butuh dua kotak,
 * dan baris mengikuti irama blok lain di halaman ini.
 */
// Resolved while rendering, not at module load: the prerender bundle imports this file before any locale is active.
const creditLine = (kind: string, credits: number) => {
	if (kind === "application") return plural(credits, { one: "# application", other: "# applications" });
	if (kind === "interview")
		return plural(credits, { one: "# interview practice session", other: "# interview practice sessions" });
	if (kind === "coach") return plural(credits, { one: "# AI Assistant message", other: "# AI Assistant messages" });
	return `${credits} ${kind}`;
};

/** The plan with the most paid orders. Update it when the sales in the admin panel say otherwise. */
const MOST_POPULAR_PLAN = "coach-20";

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
		} catch (error) {
			notifyOrderFailed(error);
		}
	};

	if (isLoading) {
		// The grid below replaces this line in place, so its height is reserved here: without it the payment
		// instructions and the FAQ jump ~1,400px down on a phone and Lighthouse counts that shift (0.35 CLS).
		// The numbers are the loaded plan list's measured height at 390, 800 and 1280 px wide, with 8 plans.
		return (
			<div className="min-h-[1971px] sm:min-h-[961px] lg:min-h-[779px]">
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
	const bundles = plans.filter((plan) => plan.kind === "bundle").toSorted((a, b) => a.priceIdr - b.priceIdr);
	const packs = plans.filter((plan) => !singles.includes(plan) && plan.kind !== "bundle");

	const contentsOf = (plan: (typeof plans)[number]) =>
		plan.items.map((item) => ({ kind: item.kind, label: creditLine(item.kind, item.credits) }));

	const priceBlock = (plan: (typeof plans)[number], size: "lg" | "sm") => {
		const reference = referencePriceIdr(plan, plans);
		return (
			<p className="flex flex-wrap items-baseline gap-x-2">
				{reference !== null ? (
					<span className="text-sm text-ink-3 tabular-nums line-through">{formatRupiah(reference)}</span>
				) : null}
				<span
					className={cn(
						"font-semibold tracking-tight text-ink tabular-nums",
						size === "lg" ? "text-[28px] leading-9" : "text-lg",
					)}
				>
					{formatRupiah(plan.priceIdr)}
				</span>
				{size === "lg" ? <span className="text-sm text-ink-3">{t`one-time`}</span> : null}
			</p>
		);
	};

	const buyButton = (plan: (typeof plans)[number], name: string, primary: boolean, className?: string) => (
		<Button
			className={cn("h-11", className)}
			variant={primary ? "primary" : "secondary"}
			aria-label={t`Buy ${name}`}
			onClick={() => void buy(plan.code)}
			disabled={createOrder.isPending}
		>
			{t`Buy`}
		</Button>
	);

	/** A bundle as a tier card: name, one line on who it is for, price, the button, then what is inside. */
	const tier = (plan: (typeof plans)[number]) => {
		const copy = getPlanCopy(plan as PlanLike, english);

		return (
			<article key={plan.code} className="flex flex-col rounded-2xl border border-line bg-surface p-6">
				<h3 className="text-xl font-semibold text-ink">{copy.name}</h3>
				{copy.tagline ? <p className="mt-1 text-sm text-ink-2">{copy.tagline}</p> : null}
				<div className="mt-5">{priceBlock(plan, "lg")}</div>
				{buyButton(plan, copy.name, false, "mt-5 w-full")}
				<ul className="mt-6 grid gap-2.5 border-t border-line pt-5 text-sm text-ink-2">
					{contentsOf(plan).map((item) => (
						<li key={item.kind} className="flex items-center gap-2.5">
							<Icon name="check" size={16} className="shrink-0 text-accent-text" />
							{item.label}
						</li>
					))}
				</ul>
			</article>
		);
	};

	/** A single-feature pack or single credit: same parts as a tier, smaller, for someone who needs one thing. */
	const small = (plan: (typeof plans)[number]) => {
		const copy = getPlanCopy(plan as PlanLike, english);
		const popular = plan.code === MOST_POPULAR_PLAN;

		return (
			<article
				key={plan.code}
				className={cn(
					"flex flex-col rounded-xl border bg-surface p-4",
					popular ? "border-accent max-sm:order-first" : "border-line",
				)}
			>
				<div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
					<h3 className="text-[15px] font-semibold text-ink">{copy.name}</h3>
					{popular ? (
						<p className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
							<Trans>Most popular</Trans>
						</p>
					) : null}
				</div>
				<p className="mt-1 text-[13px] text-ink-2">
					{contentsOf(plan)
						.map((item) => item.label)
						.join(", ")}
				</p>
				<div className="mt-auto flex items-end justify-between gap-3 pt-4">
					{priceBlock(plan, "sm")}
					{buyButton(plan, copy.name, popular, "sm:h-9")}
				</div>
			</article>
		);
	};

	return (
		<div className="grid gap-10">
			{bundles.length > 0 ? (
				<section aria-labelledby="bundles-title">
					<h2 id="bundles-title" className="sr-only">
						<Trans>Career bundles</Trans>
					</h2>
					<div className="grid gap-4 sm:grid-cols-3 sm:items-stretch">{bundles.map(tier)}</div>
				</section>
			) : null}

			{packs.length + singles.length > 0 ? (
				<section aria-labelledby="singles-title">
					<h2 id="singles-title" className="text-base font-semibold text-ink">
						<Trans>Need just one thing?</Trans>
					</h2>
					<div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{packs.map(small)}
						{singles.map(small)}
					</div>
					<p className="mt-4 text-[13px] leading-5 text-ink-3">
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
			) : null}
		</div>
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
						<dt className="inline font-medium text-ink">AI Assistant: </dt>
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
					<a
						href="/syarat"
						className="underline underline-offset-4 hover:text-accent-text pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
					>
						{t`Terms of Service`}
					</a>
					<a
						href="/refund"
						className="underline underline-offset-4 hover:text-accent-text pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
					>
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
						{t`One application credit gets you a resume and cover letter tailored to one job, with a match score. Interview practice and AI Assistant messages are paid the same way. Start free, no subscription, no promise of passing a selection.`}
					</p>
				</header>
				<div className="mt-10">
					<PricingBody signedIn={signedIn} />
				</div>
			</div>
		</main>
	);
}
