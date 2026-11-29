import { Trans } from "@lingui/react/macro";

/**
 * Urutan pembayaran manual, ditampilkan di popup tempat pembeli benar-benar membayar.
 * Nomor memakai list-decimal supaya urutannya terbaca tanpa ikon tambahan.
 */
export function PaymentSteps() {
	return (
		<div className="rounded-lg border border-line bg-sunken px-3 py-2.5">
			<ol className="grid list-decimal gap-1.5 ps-4 text-left text-xs leading-5 text-ink-2">
				<li>
					<Trans>Scan the QR below with any bank or e-wallet app that supports QRIS.</Trans>
				</li>
				<li>
					<Trans>Pay the exact amount down to the last three digits, then save the receipt.</Trans>
				</li>
				<li>
					<Trans>
						Come back to this page and upload the proof. An admin checks it 06.00–22.00 WIB.
					</Trans>
				</li>
			</ol>
		</div>
	);
}
