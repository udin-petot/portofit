import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import { Dialog, DialogContent, DialogTitle } from "@reactive-resume/ui/components/dialog";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@reactive-resume/ui/components/sheet";
import { cn } from "@reactive-resume/utils/style";
import { formatRupiah, PROOF_ACCEPT, whatsappLink } from "./config";
import { Countdown } from "./countdown";
import { orderCreditItems } from "./credit-summary";
import { savePdf } from "./invoice-sheet";
import { paymentPhase } from "./payment-phase";
import { PaymentSteps } from "./payment-steps";
import { getPlanCopy } from "./plan-copy";
import { QrMorph } from "./qr-morph";
import { useNarrowScreen } from "./use-narrow-screen";
import { useProofUpload } from "./use-proof-upload";
import { orpc } from "@/libs/orpc/client";

type PaymentDialogProps = {
	orderId: string | null;
	onClose: () => void;
	/** Dipanggil setelah pesanan baru dibuat dari keadaan hangus atau ditolak. */
	onRestart?: ((orderId: string) => void) | undefined;
};

const CHIP = {
	warn: "bg-warn-soft text-warn-text",
	accent: "bg-accent-soft text-accent-text",
	danger: "bg-danger-soft text-danger-text",
} as const;

/** Nama satuan kredit untuk satu jenis. Dipakai di ringkasan setelah pembayaran dan saldo. */
function creditNoun(kind: string, count: number) {
	if (kind === "interview") return count === 1 ? t`interview credit` : t`interview credits`;
	if (kind === "coach") return count === 1 ? t`Coach message` : t`Coach messages`;
	return count === 1 ? t`application credit` : t`application credits`;
}

/** Satu chip status. Titiknya menandai keadaan yang nyata, bukan hiasan. */
function StatusChip({ tone, children }: { tone: keyof typeof CHIP; children: ReactNode }) {
	return (
		<span
			className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium", CHIP[tone])}
		>
			<span className="size-1.5 rounded-full bg-current" />
			{children}
		</span>
	);
}

/** Rincian pesanan dalam satu kotak, dipakai semua keadaan akhir supaya bentuknya sama. */
function Detail({ rows }: { rows: Array<{ key: string; label: ReactNode; value: ReactNode }> }) {
	return (
		<dl className="divide-y divide-line rounded-lg border border-line">
			{rows.map((row) => (
				<div key={row.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
					<dt className="shrink-0 text-xs text-ink-3">{row.label}</dt>
					<dd className="min-w-0 truncate text-right text-[13px] text-ink">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

/**
 * Pembayaran manual di satu popup. Ponsel memakai lembar bawah, desktop memakai dialog tengah.
 * Menutup popup tidak membatalkan pesanan: status hidup di server dan bisa dibuka lagi kapan saja.
 */
export function PaymentDialog({ orderId, onClose, onRestart }: PaymentDialogProps) {
	const narrow = useNarrowScreen();
	const { i18n } = useLingui();
	const english = i18n.locale.startsWith("en");
	const [expired, setExpired] = useState(false);
	const [copied, setCopied] = useState(false);
	const [uploadedAt, setUploadedAt] = useState<number | null>(null);
	const fileInput = useRef<HTMLInputElement>(null);
	const proof = useProofUpload(orderId, "Bukti dari popup pembayaran");

	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		const timer = window.setInterval(() => setNow(new Date()), 1000);
		return () => window.clearInterval(timer);
	}, []);

	const status = useQuery({
		...orpc.billing.orderStatus.queryOptions({ input: { orderId: orderId ?? "" } }),
		enabled: Boolean(orderId),
		refetchInterval: (query) => {
			const state = query.state.data?.order.status;
			if (state === "lunas" || state === "hangus" || state === "ditolak") return false;
			// Setelah bukti terkirim, admin bisa memverifikasi kapan saja: rapatkan dulu, lalu longgarkan.
			const fresh = uploadedAt !== null && Date.now() - uploadedAt < 30_000;
			return fresh ? 5_000 : 15_000;
		},
	});

	const order = status.data?.order;
	const balances = status.data?.balances;
	const invoiceId = status.data?.invoiceId ?? null;
	const invoiceNumber = status.data?.invoiceNumber ?? null;
	const expiresAt = order?.expiresAt ? new Date(order.expiresAt) : null;
	const phase = paymentPhase({
		status: order?.status,
		expiresAt: expired ? new Date(0) : expiresAt,
		now,
		isPending: proof.isPending,
		statusErrors: status.failureCount,
	});

	const createOrder = useMutation(orpc.billing.createOrder.mutationOptions());
	const downloadInvoice = useMutation(orpc.invoice.download.mutationOptions({ meta: { noInvalidate: true } }));

	const plan = order
		? getPlanCopy({ code: order.planCode, name: order.planName, description: null, kind: order.kind }, english)
		: null;
	// Bundel punya beberapa jenis kredit. Jangan pernah menampilkan totalnya sebagai kredit lamaran.
	const creditItems = orderCreditItems(order);
	// Pesanan gateway tidak memakai kode unik, unggah bukti, atau konfirmasi WhatsApp: QR-nya
	// per pesanan dan kredit masuk sendiri setelah gateway melapor.
	const provider = order?.provider ?? "manual";
	const gateway = provider === "midtrans" || provider === "paywuz";

	const copyAmount = async () => {
		if (!order) return;
		await navigator.clipboard.writeText(String(order.totalIdr));
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};

	const [qrError, setQrError] = useState(false);
	const [savingQr, setSavingQr] = useState(false);

	/** PNG 600px: pengguna di HP tidak bisa memindai layarnya sendiri, jadi QR-nya harus bisa disimpan. */
	const downloadQr = async () => {
		if (!order) return;
		setQrError(false);
		setSavingQr(true);
		try {
			let href: string | null = null;
			let revoke = false;
			if (provider === "paywuz") {
				const canvas = document.getElementById("qr-download-canvas") as HTMLCanvasElement | null;
				href = canvas ? canvas.toDataURL("image/png") : null;
			} else {
				const response = await fetch(`/api/billing/qr/${order.id}`);
				if (response.ok) {
					href = URL.createObjectURL(await response.blob());
					revoke = true;
				}
			}
			if (!href) throw new Error("qr");
			const link = document.createElement("a");
			link.href = href;
			link.download = `portofit-qris-${order.id.slice(0, 8)}.png`;
			link.click();
			if (revoke) setTimeout(() => URL.revokeObjectURL(href), 1000);
		} catch {
			setQrError(true);
		} finally {
			setSavingQr(false);
		}
	};

	const handleFile = async (file: File) => {
		const sent = await proof.upload(file);
		if (!sent) return;
		setUploadedAt(Date.now());
		void status.refetch();
	};

	const restart = async () => {
		if (!order) return;
		const next = await createOrder.mutateAsync({
			planCode: order.planCode,
			// Paywuz menolak QRIS tanpa data pembeli; pesanan sebelumnya sudah menyimpannya.
			...(order.buyerName && order.buyerPhone ? { buyerName: order.buyerName, buyerPhone: order.buyerPhone } : {}),
		});
		onRestart?.(next.id);
	};

	const title =
		phase === "lunas"
			? t`Payment received`
			: phase === "kedaluwarsa"
				? t`Time is up`
				: phase === "ditolak"
					? t`Proof rejected`
					: phase === "galat"
						? t`Connection problem`
						: phase === "menunggu_dicek"
							? t`Checking your proof`
							: t`Finish the payment`;

	const summary = order ? (
		<div className="grid gap-0.5 text-center">
			<p className="text-[11px] tracking-[0.06em] text-ink-3 uppercase">
				{phase === "menunggu" || phase === "mengunggah" ? <Trans>Total to pay</Trans> : <Trans>Total</Trans>}
			</p>
			<p className="text-[30px] leading-9 font-semibold text-ink tabular-nums max-sm:text-[28px]">
				{formatRupiah(order.totalIdr)}
			</p>
			<p className="truncate text-[13px] text-ink-3">{plan?.name}</p>
		</div>
	) : (
		<div className="grid gap-2" aria-hidden="true">
			<span className="h-2.5 w-20 animate-pulse rounded-sm bg-sunken" />
			<span className="h-8 w-40 animate-pulse rounded-sm bg-sunken" />
		</div>
	);

	const planRow = { key: "plan", label: <Trans>Plan</Trans>, value: plan?.name };
	const amountRow = {
		key: "amount",
		label: phase === "ditolak" ? <Trans>Total</Trans> : <Trans>Paid</Trans>,
		value: <span className="tabular-nums">{formatRupiah(order?.totalIdr ?? 0)}</span>,
	};

	const waiting = (
		<>
			{gateway ? null : (
				<div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-sunken px-3 py-2.5">
					<div>
						<p className="text-[11px] text-ink-3">
							<Trans>Unique code</Trans>
						</p>
						<p className="font-mono text-sm font-semibold tracking-[0.08em] text-ink">
							{String(order?.uniqueCode ?? 0).padStart(3, "0")}
						</p>
					</div>
					<Button variant="secondary" size="sm" onClick={() => void copyAmount()}>
						{copied ? <Trans>Copied</Trans> : <Trans>Copy the amount</Trans>}
					</Button>
				</div>
			)}

			{gateway ? (
				<p className="text-center text-[13px] leading-5 text-ink-2">
					<Trans>Pindai dengan aplikasi bank atau e-wallet yang mendukung QRIS.</Trans>{" "}
					{order ? (
						<span className="mt-0.5 block font-mono text-[11px] text-ink-3">{order.id.slice(0, 8).toUpperCase()}</span>
					) : null}
				</p>
			) : (
				<PaymentSteps />
			)}

			{/* QR per pesanan datang dari server kita, jadi tautan Midtrans tidak pernah sampai ke browser. */}
			<QrMorph
				phase={phase}
				size={gateway ? 198 : 240}
				src={gateway && provider === "midtrans" && order ? `/api/billing/qr/${order.id}` : undefined}
				value={provider === "paywuz" && order?.qrString ? order.qrString : undefined}
			/>

			{provider === "paywuz" && order?.qrString ? (
				<div className="hidden" aria-hidden="true">
					<QRCodeCanvas id="qr-download-canvas" value={order.qrString} size={600} level="M" marginSize={2} />
				</div>
			) : null}

			{gateway && order ? (
				<div className="grid gap-1.5">
					<Button variant="secondary" className="h-11 text-xs" disabled={savingQr} onClick={() => void downloadQr()}>
						{savingQr ? <Trans>Menyimpan…</Trans> : <Trans>Unduh QR</Trans>}
					</Button>
					{qrError ? (
						<p role="alert" className="text-[11px] text-danger-text">
							<Trans>Gagal menyimpan QR. Coba lagi.</Trans>
						</p>
					) : null}
					{/* Di HP petunjuk ini mubazir: pengguna memang sedang memegang HP-nya. */}
					{narrow ? null : (
						<p className="text-[11px] text-ink-3">
							<Trans>Di HP? Unduh QR-nya, lalu pilih dari galeri di aplikasi bank atau e-wallet.</Trans>
						</p>
					)}
				</div>
			) : null}

			<div className="flex items-center justify-center gap-1.5 rounded-lg border border-line bg-sunken px-3 py-2 text-xs text-warn-text">
				<Icon name="clock" size={13} />
				<Trans>Sisa waktu</Trans>
				<Countdown
					expiresAt={expiresAt}
					onExpire={() => setExpired(true)}
					className="font-medium text-warn-text tabular-nums"
				/>
			</div>

			{gateway ? (
				<div className="grid justify-items-center gap-1">
					<p className="text-center text-[11px] leading-4 text-ink-3">
						<Trans>
							Menunggu pembayaran. Halaman ini memeriksa otomatis, dan kredit masuk begitu pembayaran lolos.
						</Trans>
					</p>
					{order ? (
						<a
							href={whatsappLink(
								`Halo admin, pembayaran pesanan ${order.id.slice(0, 8).toUpperCase()} (${formatRupiah(order.totalIdr)}) sudah berhasil tapi kredit belum masuk.`,
							)}
							target="_blank"
							rel="noreferrer"
							className="text-[11px] font-medium text-accent-text underline-offset-4 hover:underline"
						>
							<Trans>Sudah bayar tapi kredit belum masuk?</Trans>
						</a>
					) : null}
				</div>
			) : (
				<>
					<div className="grid gap-2">
						<Button className="h-11 w-full" disabled={proof.isPending} onClick={() => fileInput.current?.click()}>
							<Icon name="upload-simple" size={16} />
							{proof.isPending ? <Trans>Uploading the proof…</Trans> : <Trans>Already paid? Upload the proof</Trans>}
						</Button>
						<Button
							variant="secondary"
							className="h-11 w-full"
							onClick={() =>
								window.open(
									whatsappLink(
										`Halo PortoFit, saya mau konfirmasi pembayaran ${plan?.name ?? ""} total ${formatRupiah(
											order?.totalIdr ?? 0,
										)} (kode unik ${String(order?.uniqueCode ?? 0).padStart(3, "0")}).`,
									),
									"_blank",
									"noopener",
								)
							}
						>
							<Icon name="chat-text" size={16} />
							<Trans>Send the proof on WhatsApp</Trans>
						</Button>
					</div>

					{proof.error ? (
						<p role="alert" className="text-center text-xs text-danger-text">
							{proof.error}
						</p>
					) : null}
				</>
			)}

			{gateway ? null : (
				<p className="text-center text-[11px] text-ink-3">
					<Trans>You can close this any time; the order stays in Transactions.</Trans>
				</p>
			)}
		</>
	);

	const reviewing = (
		<>
			<QrMorph phase={phase} />
			<p className="mx-auto max-w-[330px] text-center text-[13px] leading-5 text-ink-2">
				<Trans>
					Proof sent. An admin checks it by hand, 06.00–22.00 WIB. Anything sent after hours is checked the next
					morning.
				</Trans>
				<br />
				<span className="text-ink-3">
					<Trans>Credits land in your account the moment it passes.</Trans>
				</span>
			</p>
			<Detail
				rows={[
					planRow,
					amountRow,
					{
						key: "status",
						label: <Trans>Status</Trans>,
						value: (
							<StatusChip tone="warn">
								<Trans>In review</Trans>
							</StatusChip>
						),
					},
				]}
			/>
			<Button variant="secondary" className="h-11 w-full" onClick={onClose}>
				<Trans>Close</Trans>
			</Button>
			<p className="text-center text-[11px] text-ink-3">
				<Trans>We email you the moment it is verified.</Trans>
			</p>
		</>
	);

	const paid = (
		<>
			<QrMorph phase={phase} />
			<p className="mx-auto max-w-[330px] text-center text-[13px] leading-5 text-ink-2">
				{creditItems.length > 0 ? (
					<>
						{creditItems.map((item, index) => (
							<span key={item.kind}>
								{index > 0 ? " · " : null}
								{item.credits} {creditNoun(item.kind, item.credits)}
							</span>
						))}{" "}
						<Trans>added to your account.</Trans>
					</>
				) : null}
				{balances && creditItems.length > 0 ? (
					<>
						<br />
						<span className="text-ink-3">
							<Trans>Balance now</Trans>{" "}
							<span className="font-medium text-ink">
								{creditItems.map((item, index) => (
									<span key={item.kind}>
										{index > 0 ? " · " : null}
										{balances[item.kind]} {creditNoun(item.kind, balances[item.kind])}
									</span>
								))}
								.
							</span>
						</span>
					</>
				) : null}
			</p>
			<Detail
				rows={[
					planRow,
					amountRow,
					...(invoiceNumber
						? [
								{
									key: "invoice",
									label: <Trans>Invoice</Trans>,
									value: <span className="font-medium tabular-nums">{invoiceNumber}</span>,
								},
							]
						: []),
					{
						key: "status",
						label: <Trans>Status</Trans>,
						value: (
							<StatusChip tone="accent">
								<Trans>Paid</Trans>
							</StatusChip>
						),
					},
				]}
			/>
			<div className="grid gap-2">
				<Button className="h-11 w-full" onClick={onClose}>
					<Trans>Done</Trans>
				</Button>
				<Button
					variant="secondary"
					className="h-11 w-full"
					disabled={!invoiceId || downloadInvoice.isPending}
					onClick={async () => {
						if (!invoiceId) return;
						const result = await downloadInvoice.mutateAsync({ invoiceId });
						savePdf(result.pdf, result.fileName);
					}}
				>
					<Trans>Download invoice</Trans>
				</Button>
			</div>
			<p className="text-center text-[11px] text-ink-3">
				<Trans>The invoice is attached to the email we just sent.</Trans>
			</p>
		</>
	);

	const expiredBlock = (
		<>
			<QrMorph phase={phase} />
			<div className="grid gap-1 text-center">
				<p className="text-[17px] font-semibold text-ink">
					<Trans>Order expired</Trans>
				</p>
				<p className="text-[13px] leading-5 text-ink-2">
					<Trans>The deadline passed before the proof arrived. This order is closed and cannot be paid again.</Trans>
				</p>
			</div>
			<div className="grid gap-2">
				<Button className="h-11 w-full" disabled={createOrder.isPending} onClick={() => void restart()}>
					{createOrder.isPending ? <Trans>Preparing…</Trans> : <Trans>Create a new order</Trans>}
				</Button>
				<Button variant="secondary" className="h-11 w-full" onClick={onClose}>
					<Trans>Close</Trans>
				</Button>
			</div>
		</>
	);

	const rejected = (
		<>
			<QrMorph phase={phase} />
			<p className="rounded-lg bg-danger-soft px-3 py-2.5 text-center text-[13px] leading-5 text-danger-text">
				{order?.rejectionReason ?? <Trans>The amount or the proof does not match this order.</Trans>}
			</p>
			<Detail
				rows={[
					planRow,
					amountRow,
					{
						key: "status",
						label: <Trans>Status</Trans>,
						value: (
							<StatusChip tone="danger">
								<Trans>Rejected</Trans>
							</StatusChip>
						),
					},
				]}
			/>
			<div className="grid gap-2">
				<Button className="h-11 w-full" disabled={proof.isPending} onClick={() => fileInput.current?.click()}>
					{proof.isPending ? <Trans>Uploading the proof…</Trans> : <Trans>Upload another proof</Trans>}
				</Button>
				<Button
					variant="secondary"
					className="h-11 w-full"
					disabled={createOrder.isPending}
					onClick={() => void restart()}
				>
					<Trans>Create a new order</Trans>
				</Button>
			</div>
			{proof.error ? (
				<p role="alert" className="text-center text-xs text-danger-text">
					{proof.error}
				</p>
			) : null}
			<p className="text-center text-[11px] text-ink-3">
				<Trans>You can send another proof while this order is still open.</Trans>
			</p>
		</>
	);

	const failed = (
		<>
			<QrMorph phase={phase} />
			<div className="grid gap-1 text-center">
				<p className="text-[17px] font-semibold text-ink">
					<Trans>Status could not be read</Trans>
				</p>
				<p className="text-[13px] leading-5 text-ink-2">
					<Trans>Connection problem. Your order is still saved, try loading its status again.</Trans>
				</p>
			</div>
			<Button className="h-11 w-full" onClick={() => void status.refetch()}>
				<Trans>Try again</Trans>
			</Button>
		</>
	);

	/** Keadaan yang punya kotak rincian sendiri tidak perlu ringkasan nominal di atas. */
	const showsSummary = phase === "menunggu" || phase === "mengunggah" || phase === "kedaluwarsa" || phase === "galat";

	const body = (
		<div className="grid gap-4">
			<input
				ref={fileInput}
				type="file"
				accept={PROOF_ACCEPT}
				aria-label={t`Upload payment proof`}
				className="sr-only"
				disabled={proof.isPending}
				onChange={(event) => {
					const file = event.currentTarget.files?.[0];
					event.currentTarget.value = "";
					if (file) void handleFile(file);
				}}
			/>
			{phase === "menyiapkan" ? (
				<>
					<div className="mx-auto size-[240px] animate-pulse rounded-xl bg-sunken" />
					<p className="text-center text-xs text-ink-3">
						<Trans>Preparing your payment…</Trans>
					</p>
				</>
			) : (
				<>
					{showsSummary ? summary : null}
					{phase === "menunggu" || phase === "mengunggah" ? waiting : null}
					{phase === "menunggu_dicek" ? reviewing : null}
					{phase === "lunas" ? paid : null}
					{phase === "kedaluwarsa" ? expiredBlock : null}
					{phase === "ditolak" ? rejected : null}
					{phase === "galat" ? failed : null}
				</>
			)}
		</div>
	);

	if (!orderId) return null;

	const handleOpenChange = (open: boolean) => {
		if (open) return;
		if (proof.isPending) return;
		onClose();
	};

	if (narrow) {
		return (
			<Sheet open onOpenChange={handleOpenChange}>
				<SheetContent
					side="bottom"
					showCloseButton={!proof.isPending}
					closeLabel={t`Close`}
					className="max-h-[92svh] gap-2 pb-[env(safe-area-inset-bottom)]"
				>
					<SheetHeader className="pe-6">
						<SheetTitle className="px-10 text-center font-sans text-[17px] font-semibold">{title}</SheetTitle>
					</SheetHeader>
					<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">{body}</div>
				</SheetContent>
			</Sheet>
		);
	}

	return (
		<Dialog open onOpenChange={handleOpenChange}>
			<DialogContent
				showCloseButton={!proof.isPending}
				closeLabel={t`Close`}
				className="no-scrollbar max-w-[460px] p-5"
			>
				<DialogTitle className="w-full text-center font-sans text-[17px] font-semibold">{title}</DialogTitle>
				<div aria-live="polite" className="sr-only">
					{title}
				</div>
				{body}
			</DialogContent>
		</Dialog>
	);
}
