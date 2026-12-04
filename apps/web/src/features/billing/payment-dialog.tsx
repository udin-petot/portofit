import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import { Dialog, DialogContent, DialogTitle } from "@reactive-resume/ui/components/dialog";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@reactive-resume/ui/components/sheet";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { formatRupiah, PROOF_ACCEPT, whatsappLink } from "./config";
import { Countdown } from "./countdown";
import { orderCreditItems, type CreditItem } from "./credit-summary";
import { savePdf } from "./invoice-sheet";
import { paymentPhase, type PaymentPhase } from "./payment-phase";
import { PaymentQr } from "./payment-qr";
import { PaymentSteps } from "./payment-steps";
import { getPlanCopy } from "./plan-copy";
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
	danger: "bg-danger-soft text-danger-text",
} as const;

/** Ikon kecil sebaris dengan judul untuk keadaan akhir. Diam: tanda keadaan, bukan hiasan yang bergerak. */
const TITLE_ICON: Partial<
	Record<PaymentPhase, { name: "check-circle" | "x-circle" | "warning-circle" | "clock"; ink: string }>
> = {
	lunas: { name: "check-circle", ink: "text-accent-text" },
	kedaluwarsa: { name: "x-circle", ink: "text-ink-3" },
	ditolak: { name: "x-circle", ink: "text-danger-text" },
	galat: { name: "warning-circle", ink: "text-warn-text" },
	menunggu_dicek: { name: "clock", ink: "text-warn-text" },
};

/** Nama satuan kredit untuk satu jenis. Dipakai di isi paket, yang ditambahkan, dan saldo. */
function creditNoun(kind: string, count: number) {
	if (kind === "interview") return count === 1 ? t`interview credit` : t`interview credits`;
	if (kind === "coach") {
		// A count inside a sentence ("10 pesan Coach"), not the heading "Pesan Coach" used elsewhere.
		return count === 1 ? t`Coach message` : t({ context: "credit count", message: "Coach messages" });
	}
	return count === 1 ? t`application credit` : t`application credits`;
}

/** "1 kredit lamaran · 10 pesan Coach" dalam satu baris. */
function creditList(items: CreditItem[], count: (item: CreditItem) => number = (item) => item.credits) {
	return items.map((item) => `${count(item)} ${creditNoun(item.kind, count(item))}`).join(" · ");
}

/** Satu chip status. Titiknya menandai keadaan yang nyata, bukan hiasan. */
function StatusChip({ tone, children }: { tone: keyof typeof CHIP; children: ReactNode }) {
	return (
		<span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", CHIP[tone])}>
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
					<dt className="shrink-0 text-sm text-ink-2">{row.label}</dt>
					<dd className="min-w-0 truncate text-right text-sm text-ink">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

/**
 * Pembayaran di satu popup. Ponsel memakai lembar bawah, desktop memakai dialog tengah.
 * Menutup popup tidak membatalkan pesanan: status hidup di server dan bisa dibuka lagi kapan saja.
 * Membatalkan adalah tombol tersendiri.
 */
export function PaymentDialog({ orderId, onClose, onRestart }: PaymentDialogProps) {
	const narrow = useNarrowScreen();
	const navigate = useNavigate();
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
	const cancelOrder = useMutation(orpc.billing.cancelOrder.mutationOptions());
	const downloadInvoice = useMutation(orpc.invoice.download.mutationOptions({ meta: { noInvalidate: true } }));

	const plan = order
		? getPlanCopy({ code: order.planCode, name: order.planName, description: null, kind: order.kind }, english)
		: null;
	// Bundel punya beberapa jenis kredit. Jangan pernah menampilkan totalnya sebagai kredit lamaran.
	const creditItems = orderCreditItems(order);
	const contents = creditList(creditItems);
	// Pesanan gateway tidak memakai kode unik, unggah bukti, atau konfirmasi WhatsApp: QR-nya
	// per pesanan dan kredit masuk sendiri setelah gateway melapor.
	const provider = order?.provider ?? "manual";
	const gateway = provider === "midtrans" || provider === "paywuz";
	const orderNumber = order ? order.id.slice(0, 8).toUpperCase() : "";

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

	const cancel = async () => {
		if (!order) return;
		try {
			await cancelOrder.mutateAsync({ orderId: order.id });
			toast.add({ type: "success", description: t`Order cancelled. Nothing was charged.` });
			onClose();
		} catch {
			toast.add({ type: "error", description: t`Could not cancel the order. Try again.` });
			void status.refetch();
		}
	};

	/** Kredit lamaran dipakai di lamaran; wawancara dan Coach dipakai di Persiapan. */
	const openCredits = () => {
		const target =
			creditItems.length === 0 || creditItems.some((item) => item.kind === "application")
				? "/dashboard/applications"
				: "/dashboard/career";
		onClose();
		void navigate({ to: target });
	};

	const title =
		phase === "lunas"
			? t`Payment received`
			: phase === "kedaluwarsa"
				? t`Order closed`
				: phase === "ditolak"
					? t`Proof rejected`
					: phase === "galat"
						? t`Connection problem`
						: phase === "menunggu_dicek"
							? t`Checking your proof`
							: t`Finish the payment`;

	const titleIcon = TITLE_ICON[phase];
	const heading = (
		<>
			{titleIcon ? <Icon name={titleIcon.name} size={20} className={cn("shrink-0", titleIcon.ink)} /> : null}
			{title}
		</>
	);

	const summary = order ? (
		<div className="grid gap-0.5 text-center">
			<p className="text-sm text-ink-2">
				<Trans>Total to pay</Trans>
			</p>
			<p className="text-[30px] leading-9 font-semibold text-ink tabular-nums max-sm:text-[28px]">
				{formatRupiah(order.totalIdr)}
			</p>
			<p className="text-sm leading-5 text-ink-2">
				<span className="font-medium text-ink">{plan?.name}</span>
				{contents ? <span> · {contents}</span> : null}
			</p>
		</div>
	) : (
		<div className="grid justify-items-center gap-2" aria-hidden="true">
			<span className="h-3 w-24 animate-pulse rounded-sm bg-sunken" />
			<span className="h-8 w-40 animate-pulse rounded-sm bg-sunken" />
		</div>
	);

	const planRow = { key: "plan", label: <Trans>Plan</Trans>, value: plan?.name };
	const totalRow = {
		key: "amount",
		label: <Trans>Total</Trans>,
		value: <span className="tabular-nums">{formatRupiah(order?.totalIdr ?? 0)}</span>,
	};

	/** Nomor pesanan, batalkan, dan bantuan: sama untuk jalur QRIS otomatis dan manual. */
	const orderFooter = order ? (
		<div className="grid gap-1 border-t border-line pt-3 text-sm">
			<div className="flex items-center justify-between gap-3">
				<p className="text-ink-2">
					<Trans>Order no.</Trans> <span className="font-mono text-ink">{orderNumber}</span>
				</p>
				<button
					type="button"
					disabled={cancelOrder.isPending}
					onClick={() => void cancel()}
					className="inline-flex min-h-10 items-center font-medium text-danger-text underline-offset-4 hover:underline disabled:opacity-50"
				>
					{cancelOrder.isPending ? <Trans>Cancelling…</Trans> : <Trans>Cancel order</Trans>}
				</button>
			</div>
			{gateway ? (
				<a
					href={whatsappLink(
						`Halo admin, pembayaran pesanan ${orderNumber} (${formatRupiah(order.totalIdr)}) sudah berhasil tapi kredit belum masuk.`,
					)}
					target="_blank"
					rel="noreferrer"
					className="inline-flex min-h-10 items-center justify-self-start font-medium text-accent-text underline-offset-4 hover:underline"
				>
					<Trans>Paid but the credits have not arrived?</Trans>
				</a>
			) : null}
		</div>
	) : null;

	const waiting = (
		<>
			{gateway ? null : (
				<div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-sunken px-3 py-2.5">
					<div>
						<p className="text-sm text-ink-2">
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
				<p className="text-center text-sm leading-5 text-balance text-ink-2">
					{narrow ? (
						<Trans>Save the QR, then open your bank or e-wallet app, choose Scan and pick it from the gallery.</Trans>
					) : (
						<Trans>Scan it with any bank or e-wallet app that supports QRIS.</Trans>
					)}
				</p>
			) : (
				<PaymentSteps />
			)}

			<div className="grid gap-2">
				{/* QR per pesanan datang dari server kita, jadi tautan Midtrans tidak pernah sampai ke browser. */}
				<PaymentQr
					size={gateway ? 198 : 240}
					src={gateway && provider === "midtrans" && order ? `/api/billing/qr/${order.id}` : undefined}
					value={provider === "paywuz" && order?.qrString ? order.qrString : undefined}
				/>
				<p className="text-center text-sm text-ink-2">
					<Trans>
						Valid for <Countdown expiresAt={expiresAt} onExpire={() => setExpired(true)} className="font-medium" />
					</Trans>
				</p>
			</div>

			{provider === "paywuz" && order?.qrString ? (
				<div className="hidden" aria-hidden="true">
					<QRCodeCanvas id="qr-download-canvas" value={order.qrString} size={600} level="M" marginSize={2} />
				</div>
			) : null}

			{gateway && order ? (
				<div className="grid gap-1.5">
					{/* Di HP QR di layar sendiri tidak bisa dipindai, jadi menyimpannya adalah langkah utama. */}
					<Button
						variant={narrow ? "primary" : "secondary"}
						className="h-11 w-full"
						disabled={savingQr}
						onClick={() => void downloadQr()}
					>
						<Icon name="download-simple" size={16} />
						{savingQr ? <Trans>Saving…</Trans> : <Trans>Download the QR</Trans>}
					</Button>
					{qrError ? (
						<p role="alert" className="text-center text-sm text-danger-text">
							<Trans>Could not save the QR. Try again.</Trans>
						</p>
					) : null}
				</div>
			) : null}

			{gateway ? (
				<p className="text-center text-sm leading-5 text-balance text-ink-2">
					<Trans>Waiting for the payment. Credits arrive by themselves once it goes through.</Trans>
				</p>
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
						<p role="alert" className="text-center text-sm text-danger-text">
							{proof.error}
						</p>
					) : null}
				</>
			)}

			{orderFooter}
		</>
	);

	const reviewing = (
		<>
			<p className="text-center text-sm leading-5 text-balance text-ink-2">
				<Trans>
					Proof sent. An admin checks it by hand, 06.00–22.00 WIB. Anything sent after hours is checked the next
					morning. Credits land in your account the moment it passes.
				</Trans>
			</p>
			<Detail
				rows={[
					planRow,
					totalRow,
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
		</>
	);

	// Saldo hanya ditulis bila berbeda dari yang baru ditambahkan; kalau sama, kalimat kedua mengulang yang pertama.
	const showBalance = Boolean(balances) && creditItems.some((item) => (balances?.[item.kind] ?? 0) > item.credits);

	const paid = (
		<>
			{creditItems.length > 0 ? (
				<p className="text-center text-sm leading-5 text-balance text-ink-2">
					<Trans>Added: {contents}.</Trans>
					{showBalance ? (
						<>
							<br />
							<Trans>Balance now: {creditList(creditItems, (item) => balances?.[item.kind] ?? 0)}.</Trans>
						</>
					) : null}
				</p>
			) : null}
			<Detail
				rows={[
					planRow,
					{
						key: "amount",
						label: <Trans>Amount paid</Trans>,
						value: <span className="tabular-nums">{formatRupiah(order?.totalIdr ?? 0)}</span>,
					},
				]}
			/>
			<div className="grid gap-2">
				<Button className="h-11 w-full" onClick={openCredits}>
					<Trans>Use them now</Trans>
				</Button>
				<Button variant="secondary" className="h-11 w-full" onClick={onClose}>
					<Trans>Close</Trans>
				</Button>
			</div>
			{invoiceId ? (
				<p className="text-center text-sm text-ink-2">
					<Trans>Invoice {invoiceNumber} is also in your email.</Trans>{" "}
					<button
						type="button"
						disabled={downloadInvoice.isPending}
						onClick={async () => {
							const result = await downloadInvoice.mutateAsync({ invoiceId });
							savePdf(result.pdf, result.fileName);
						}}
						className="font-medium text-accent-text underline-offset-4 hover:underline disabled:opacity-50"
					>
						<Trans>Download</Trans>
					</button>
				</p>
			) : null}
		</>
	);

	const expiredBlock = (
		<>
			<p className="text-center text-sm leading-5 text-balance text-ink-2">
				<Trans>This order can no longer be paid. Nothing was charged.</Trans>
			</p>
			<Detail rows={[planRow, totalRow]} />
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
			<p className="rounded-lg bg-danger-soft px-3 py-2.5 text-center text-sm leading-5 text-danger-text">
				{order?.rejectionReason ?? <Trans>The amount or the proof does not match this order.</Trans>}
			</p>
			<Detail
				rows={[
					planRow,
					totalRow,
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
				<p role="alert" className="text-center text-sm text-danger-text">
					{proof.error}
				</p>
			) : null}
		</>
	);

	const failed = (
		<>
			<p className="text-center text-sm leading-5 text-balance text-ink-2">
				<Trans>The status could not be loaded. Your order is still saved, so try again.</Trans>
			</p>
			<Button className="h-11 w-full" onClick={() => void status.refetch()}>
				<Trans>Try again</Trans>
			</Button>
		</>
	);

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
					<div className="mx-auto size-[198px] animate-pulse rounded-xl bg-sunken" />
					<p className="text-center text-sm text-ink-2">
						<Trans>Preparing your payment…</Trans>
					</p>
				</>
			) : (
				<>
					{phase === "menunggu" || phase === "mengunggah" ? (
						<>
							{summary}
							{waiting}
						</>
					) : null}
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

	const busy = proof.isPending || cancelOrder.isPending;

	const handleOpenChange = (open: boolean) => {
		if (open) return;
		if (busy) return;
		onClose();
	};

	if (narrow) {
		return (
			<Sheet open onOpenChange={handleOpenChange}>
				<SheetContent
					side="bottom"
					showCloseButton={!busy}
					closeLabel={t`Close`}
					className="max-h-[92svh] gap-2 pb-[env(safe-area-inset-bottom)]"
				>
					<SheetHeader className="pe-6">
						<SheetTitle className="flex items-center justify-center gap-2 px-10 font-sans text-[17px] font-semibold">
							{heading}
						</SheetTitle>
					</SheetHeader>
					<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">{body}</div>
				</SheetContent>
			</Sheet>
		);
	}

	return (
		<Dialog open onOpenChange={handleOpenChange}>
			<DialogContent showCloseButton={!busy} closeLabel={t`Close`} className="no-scrollbar max-w-[460px] p-5">
				<DialogTitle className="flex w-full items-center justify-center gap-2 font-sans text-[17px] font-semibold">
					{heading}
				</DialogTitle>
				<div aria-live="polite" className="sr-only">
					{title}
				</div>
				{body}
			</DialogContent>
		</Dialog>
	);
}
