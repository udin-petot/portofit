import { QRCodeSVG } from "qrcode.react";
import { QRIS_IMAGE_PATH } from "./config";

type PaymentQrProps = {
	/** Gambar QR per pesanan dari server kita (Midtrans). Tanpa ini dan tanpa `value` dipakai QRIS statis. */
	src?: string | undefined;
	/** Payload QR sebagai string, untuk provider yang tidak mengirim gambar (Paywuz). */
	value?: string | undefined;
	size?: number | undefined;
};

/** QR pembayaran di atas putih, karena aplikasi bank tidak bisa membaca QR di latar gelap. */
export function PaymentQr({ src, value, size = 240 }: PaymentQrProps) {
	if (value) {
		return (
			<div className="mx-auto grid place-items-center rounded-xl bg-white" style={{ width: size, height: size }}>
				<QRCodeSVG value={value} size={size - 16} level="M" marginSize={0} />
			</div>
		);
	}

	return (
		<img
			src={src ?? QRIS_IMAGE_PATH}
			alt=""
			className="mx-auto rounded-xl bg-white object-contain"
			style={{ width: size, height: size }}
		/>
	);
}
