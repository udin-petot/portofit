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
import { IconButton } from "@reactive-resume/ui/components/icon-button";
import { Sheet, SheetContent, SheetTitle } from "@reactive-resume/ui/components/sheet";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { formatRupiah, PROOF_ACCEPT, whatsappLink } from "./config";
import { Countdown } from "./countdown";
import { orderCreditItems, type CreditItem } from "./credit-summary";
import { savePdf } from "./invoice-sheet";
import { notifyOrderFailed } from "./order-error";
import { PaidMark, RejectedMark } from "./payment-marks";
import { paymentPhase } from "./payment-phase";
import { PaymentQr } from "./payment-qr";
import { getPlanCopy } from "./plan-copy";
import { useNarrowScreen } from "./use-narrow-screen";
import { useProofUpload } from "./use-proof-upload";
import { WaitingClock } from "./waiting-clock";
import { orpc } from "@/libs/orpc/client";

type PaymentDialogProps = {
	orderId: string | null;
	onClose: () => void;
	/** Dipanggil setelah pesanan baru dibuat dari keadaan hangus atau ditolak. */
	onRestart?: ((orderId: string) => void) | undefined;
};

type DetailRow = { key: string; label: ReactNode; value: ReactNode };

type DetailListProps = { rows: DetailRow[]; className?: string };

/** Nama satuan kredit untuk satu jenis. Dipakai di isi paket, yang ditambahkan, dan saldo. */
function creditNoun(kind: string, count: number) {
	if (kind === "interview") return count === 1 ? t`interview credit` : t`interview credits`;
	if (kind === "coach") {
		// A count inside a sentence ("10 pesan Coach"), not the heading "Pesan Coach" used elsewhere.
		return count === 1 ? t`AI Assistant message` : t({ context: "credit count", message: "AI Assistant messages" });
	}
	return count === 1 ? t`application credit` : t`application credits`;
}

function creditLabel(item: CreditItem, count: number = item.credits) {
	return `${count} ${creditNoun(item.kind, count)}`;
}

/** Baris label dan nilai. Dipakai rincian pesanan di semua keadaan, supaya bentuknya sama. */
function DetailList({ rows, className }: DetailListProps) {
	return (
		<dl className={cn("grid gap-3 text-sm", className)}>
			{rows.map((row) => (
				<div key={row.key} className="flex items-start justify-between gap-4">
					<dt className="shrink-0 text-ink-2">{row.label}</dt>
					<dd className="min-w-0 text-right text-ink">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

/** "5 Des 2026, 03.35 WIB": jam Jakarta, karena QRIS dan admin bekerja di WIB. */
function formatDeadline(date: Date, locale: string) {
	const text = new Intl.DateTimeFormat(locale, {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Jakarta",
	}).format(date);
	return `${text} WIB`;
}

/**
 * Pembayaran di satu popup. Desktop: dua kartu berdampingan (QR di kiri, rincian dan langkah di kanan).
 * Ponsel: lembar bawah, kartu QR di atas dan rincian di bawahnya. Keadaan akhir memakai satu kartu
 * dengan tanda beranimasi: centang hijau untuk lunas, silang merah untuk ditutup atau ditolak.
 * Menutup popup tidak membatalkan pesanan; membatalkan adalah tombol tersendiri.
 */
export function PaymentDialog({ orderId, onClose, onRestart }: PaymentDialogProps) {
	const narrow = useNarrowScreen();
	const navigate = useNavigate();
	const { i18n } = useLingui();
	const english = i18n.locale.startsWith("en");
	const [expired, setExpired] = useState(false);
	const [copied, setCopied] = useState<"amount" | "order" | null>(null);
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
	// Pesanan gateway tidak memakai kode unik, unggah bukti, atau konfirmasi WhatsApp: QR-nya
	// per pesanan dan kredit masuk sendiri setelah gateway melapor.
	const provider = order?.provider ?? "manual";
	const gateway = provider === "midtrans" || provider === "paywuz";
	const orderNumber = order ? order.id.slice(0, 8).toUpperCase() : "";
	const total = formatRupiah(order?.totalIdr ?? 0);

	const copy = async (text: string, which: "amount" | "order") => {
		await navigator.clipboard.writeText(text);
		setCopied(which);
		setTimeout(() => setCopied(null), 2000);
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
		try {
			const next = await createOrder.mutateAsync({
				planCode: order.planCode,
				// Paywuz menolak QRIS tanpa data pembeli; pesanan sebelumnya sudah menyimpannya.
				...(order.buyerName && order.buyerPhone ? { buyerName: order.buyerName, buyerPhone: order.buyerPhone } : {}),
			});
			onRestart?.(next.id);
		} catch (error) {
			notifyOrderFailed(error);
		}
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

	/** Halaman ini sudah memeriksa sendiri; tombolnya untuk pembeli yang baru selesai bayar dan tidak mau menunggu. */
	const checkStatus = async () => {
		const result = await status.refetch();
		if (result.data?.order.status === "menunggu_bayar") {
			toast.add({ type: "info", description: t`No payment yet. This page keeps checking by itself.` });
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

	const orderNumberValue = (
		<span className="inline-flex items-center gap-1 font-medium tabular-nums">
			{orderNumber}
			<IconButton
				icon={copied === "order" ? "check" : "copy"}
				label={t`Copy the order number`}
				size="icon-sm"
				iconSize={15}
				className="-my-1 text-accent-text"
				onClick={() => void copy(orderNumber, "order")}
			/>
		</span>
	);

	const contentsValue =
		creditItems.length > 0 ? (
			<span className="grid gap-0.5">
				{creditItems.map((item) => (
					<span key={item.kind}>{creditLabel(item)}</span>
				))}
			</span>
		) : (
			plan?.name
		);

	/* Menunggu bayar: kartu QR dan kartu rincian. */

	const qrCard = order ? (
		<section className="grid gap-4 rounded-2xl border border-line bg-raised p-5 text-center sm:p-6">
			<div className="grid gap-1">
				<p className="text-sm text-ink-2">
					<Trans>Finish the payment within</Trans>
				</p>
				<Countdown
					expiresAt={expiresAt}
					onExpire={() => setExpired(true)}
					className="text-[32px] leading-10 font-semibold text-danger-text"
				/>
				{expiresAt ? (
					<p className="text-sm text-ink-3">
						<Trans>Pay by {formatDeadline(expiresAt, i18n.locale)}</Trans>
					</p>
				) : null}
			</div>

			<hr className="border-line" />

			<div className="grid gap-1">
				<p className="flex items-center justify-center gap-1.5">
					<span className="text-[28px] leading-9 font-semibold text-ink tabular-nums">{total}</span>
					<IconButton
						icon={copied === "amount" ? "check" : "copy"}
						label={t`Copy the amount`}
						size="icon-sm"
						iconSize={16}
						className="text-accent-text"
						onClick={() => void copy(String(order.totalIdr), "amount")}
					/>
				</p>
				<p className="text-sm font-medium text-ink">
					<Trans>QRIS PortoFit</Trans>
				</p>
			</div>

			{/* QR per pesanan datang dari server kita, jadi tautan Midtrans tidak pernah sampai ke browser. */}
			<PaymentQr
				size={narrow ? 220 : 200}
				src={gateway && provider === "midtrans" ? `/api/billing/qr/${order.id}` : undefined}
				value={provider === "paywuz" && order.qrString ? order.qrString : undefined}
			/>

			{provider === "paywuz" && order.qrString ? (
				<div className="hidden" aria-hidden="true">
					<QRCodeCanvas id="qr-download-canvas" value={order.qrString} size={600} level="M" marginSize={2} />
				</div>
			) : null}

			<p className="text-left text-sm leading-5 text-ink-2">
				{narrow ? (
					<Trans>
						Paying from this phone? Save the image, then in your e-wallet or mobile banking choose scan from gallery.
					</Trans>
				) : gateway ? (
					<Trans>Scan it with a bank or e-wallet app. The status changes by itself once you pay.</Trans>
				) : (
					<Trans>Scan the QR with a bank or e-wallet app that supports QRIS.</Trans>
				)}
			</p>

			{gateway ? (
				<div className="grid gap-1.5">
					<Button variant="secondary" className="h-11 w-full" disabled={savingQr} onClick={() => void downloadQr()}>
						{savingQr ? <Trans>Saving…</Trans> : <Trans>Save the QR image</Trans>}
					</Button>
					{qrError ? (
						<p role="alert" className="text-sm text-danger-text">
							<Trans>Could not save the QR. Try again.</Trans>
						</p>
					) : null}
				</div>
			) : null}
		</section>
	) : null;

	const steps = gateway
		? [
				t`Open a bank or e-wallet app that supports QRIS.`,
				t`Scan the QR and check that the amount is ${total}.`,
				t`This page changes by itself once the payment arrives.`,
			]
		: [
				t`Scan the QR with a bank or e-wallet app that supports QRIS.`,
				t`Pay ${total} exactly, down to the last three digits, and keep the receipt.`,
				t`Upload the receipt here. An admin checks it 06.00–22.00 WIB.`,
			];

	const detailsCard = order ? (
		<section className="grid content-start gap-5 sm:rounded-2xl sm:border sm:border-line sm:bg-raised sm:p-6">
			<h3 className="text-base font-semibold text-ink">
				<Trans>Order details</Trans>
			</h3>
			<DetailList
				rows={[
					{ key: "number", label: <Trans>Order number</Trans>, value: orderNumberValue },
					{ key: "plan", label: <Trans>Plan</Trans>, value: plan?.name },
					{ key: "contents", label: <Trans>Contents</Trans>, value: contentsValue },
					...(gateway
						? []
						: [
								{
									key: "code",
									label: <Trans>Unique code</Trans>,
									value: <span className="tabular-nums">{String(order.uniqueCode).padStart(3, "0")}</span>,
								},
							]),
					{ key: "method", label: <Trans>Method</Trans>, value: "QRIS" },
				]}
			/>

			<hr className="border-line" />

			<ol className="grid list-decimal gap-3 ps-5 text-sm leading-5 text-ink-2 marker:text-ink-3">
				{steps.map((step) => (
					<li key={step}>{step}</li>
				))}
			</ol>

			<div className="grid gap-2">
				{gateway ? (
					<Button className="h-11 w-full" disabled={status.isFetching} onClick={() => void checkStatus()}>
						{status.isFetching ? <Trans>Checking…</Trans> : <Trans>Check the payment status</Trans>}
					</Button>
				) : (
					<>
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
										`Halo PortoFit, saya mau konfirmasi pembayaran ${plan?.name ?? ""} total ${total} (kode unik ${String(order.uniqueCode).padStart(3, "0")}).`,
									),
									"_blank",
									"noopener",
								)
							}
						>
							<Icon name="chat-text" size={16} />
							<Trans>Send the proof on WhatsApp</Trans>
						</Button>
						{proof.error ? (
							<p role="alert" className="text-center text-sm text-danger-text">
								{proof.error}
							</p>
						) : null}
					</>
				)}
				<button
					type="button"
					disabled={cancelOrder.isPending}
					onClick={() => void cancel()}
					className="min-h-11 text-sm font-medium text-danger-text underline-offset-4 hover:underline disabled:opacity-50"
				>
					{cancelOrder.isPending ? <Trans>Cancelling…</Trans> : <Trans>Cancel order</Trans>}
				</button>
			</div>

			{gateway ? (
				<p className="text-center text-sm text-ink-2">
					<a
						href={whatsappLink(
							`Halo admin, pembayaran pesanan ${orderNumber} (${total}) sudah berhasil tapi kredit belum masuk.`,
						)}
						target="_blank"
						rel="noreferrer"
						className="underline underline-offset-4 hover:text-accent-text"
					>
						<Trans>Paid but the credits have not arrived?</Trans>
					</a>
				</p>
			) : null}
		</section>
	) : null;

	/* Keadaan akhir: satu kartu dengan tanda. */

	// Saldo hanya ditulis bila berbeda dari yang baru ditambahkan; kalau sama, kalimat kedua mengulang yang pertama.
	const showBalance = Boolean(balances) && creditItems.some((item) => (balances?.[item.kind] ?? 0) > item.credits);
	const added = creditItems.map((item) => creditLabel(item)).join(", ");
	const balanceText = creditItems.map((item) => creditLabel(item, balances?.[item.kind] ?? 0)).join(", ");

	const summaryRows = (amountLabel: ReactNode): DetailRow[] => [
		{ key: "number", label: <Trans>Order number</Trans>, value: <span className="tabular-nums">{orderNumber}</span> },
		{ key: "plan", label: <Trans>Plan</Trans>, value: plan?.name },
		{ key: "amount", label: amountLabel, value: <span className="tabular-nums">{total}</span> },
	];

	const endMark =
		phase === "lunas" ? (
			<PaidMark />
		) : phase === "kedaluwarsa" || phase === "ditolak" ? (
			<RejectedMark />
		) : phase === "menunggu_dicek" ? (
			<WaitingClock />
		) : (
			<span className="grid size-[88px] place-items-center rounded-full bg-warn-soft text-warn-text sm:size-24">
				<Icon name="warning-circle" size={44} />
			</span>
		);

	const endBody =
		phase === "lunas" ? (
			<>
				{creditItems.length > 0 ? (
					<p className="text-sm leading-5 text-balance text-ink-2">
						<Trans>Added to your account: {added}.</Trans>
						{showBalance ? (
							<>
								{" "}
								<Trans>Balance now: {balanceText}.</Trans>
							</>
						) : null}
					</p>
				) : null}
				<DetailList
					className="rounded-xl border border-line p-4 text-left"
					rows={summaryRows(<Trans>Amount paid</Trans>)}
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
					<p className="text-sm text-ink-2">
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
		) : phase === "kedaluwarsa" ? (
			<>
				<p className="text-sm leading-5 text-balance text-ink-2">
					<Trans>This order can no longer be paid. Nothing was charged.</Trans>
				</p>
				<DetailList className="rounded-xl border border-line p-4 text-left" rows={summaryRows(<Trans>Total</Trans>)} />
				<div className="grid gap-2">
					<Button className="h-11 w-full" disabled={createOrder.isPending} onClick={() => void restart()}>
						{createOrder.isPending ? <Trans>Preparing…</Trans> : <Trans>Create a new order</Trans>}
					</Button>
					<Button variant="secondary" className="h-11 w-full" onClick={onClose}>
						<Trans>Close</Trans>
					</Button>
				</div>
			</>
		) : phase === "ditolak" ? (
			<>
				<p className="text-sm leading-5 text-balance text-ink-2">
					{order?.rejectionReason ?? <Trans>The amount or the proof does not match this order.</Trans>}
				</p>
				<DetailList className="rounded-xl border border-line p-4 text-left" rows={summaryRows(<Trans>Total</Trans>)} />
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
					<p role="alert" className="text-sm text-danger-text">
						{proof.error}
					</p>
				) : null}
			</>
		) : phase === "menunggu_dicek" ? (
			<>
				<p className="text-sm leading-5 text-balance text-ink-2">
					<Trans>
						Proof sent. An admin checks it by hand, 06.00–22.00 WIB. Anything sent after hours is checked the next
						morning. Credits land in your account the moment it passes.
					</Trans>
				</p>
				<Button variant="secondary" className="h-11 w-full" onClick={onClose}>
					<Trans>Close</Trans>
				</Button>
			</>
		) : (
			<>
				<p className="text-sm leading-5 text-balance text-ink-2">
					<Trans>The status could not be loaded. Your order is still saved, so try again.</Trans>
				</p>
				<Button className="h-11 w-full" onClick={() => void status.refetch()}>
					<Trans>Try again</Trans>
				</Button>
			</>
		);

	if (!orderId) return null;

	const busy = proof.isPending || cancelOrder.isPending;
	const waiting = phase === "menunggu" || phase === "mengunggah";

	const handleOpenChange = (open: boolean) => {
		if (open) return;
		if (busy) return;
		onClose();
	};

	const fileField = (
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
	);

	const titleClass = "text-center font-sans text-xl leading-7 font-semibold text-ink";

	/** Judul memakai komponen judul milik dialog atau lembar, supaya pembaca layar tetap membacanya. */
	const content = (Title: typeof DialogTitle | typeof SheetTitle) => {
		if (phase === "menyiapkan") {
			return (
				<div className="grid justify-items-center gap-4 py-6">
					<Title className={titleClass}>{title}</Title>
					<div className="size-[200px] animate-pulse rounded-xl bg-sunken" />
					<p className="text-sm text-ink-2">
						<Trans>Preparing your payment…</Trans>
					</p>
				</div>
			);
		}

		if (waiting) {
			return (
				<div className="grid gap-5">
					{fileField}
					<Title className={titleClass}>{title}</Title>
					<div className="grid gap-6 sm:grid-cols-2 sm:items-start sm:gap-4">
						{qrCard}
						{detailsCard}
					</div>
				</div>
			);
		}

		return (
			<div className="grid justify-items-center gap-4 text-center">
				{fileField}
				<div className="pt-2">{endMark}</div>
				<Title className={titleClass}>{title}</Title>
				<div className="grid w-full gap-4">{endBody}</div>
			</div>
		);
	};

	if (narrow) {
		return (
			<Sheet open onOpenChange={handleOpenChange}>
				<SheetContent
					side="bottom"
					showCloseButton={!busy}
					closeLabel={t`Close`}
					className={cn("max-h-[94svh] gap-0 pb-[env(safe-area-inset-bottom)]", waiting ? "bg-bg" : "bg-raised")}
				>
					<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-6">{content(SheetTitle)}</div>
				</SheetContent>
			</Sheet>
		);
	}

	return (
		<Dialog open onOpenChange={handleOpenChange}>
			<DialogContent
				showCloseButton={!busy}
				closeLabel={t`Close`}
				className={cn("no-scrollbar", waiting ? "bg-bg p-6 sm:max-w-[880px]" : "p-6 sm:max-w-[420px]")}
			>
				<div aria-live="polite" className="sr-only">
					{title}
				</div>
				{content(DialogTitle)}
			</DialogContent>
		</Dialog>
	);
}
