type OrderLike = {
	status: string;
	uniqueCode: number;
	expiresAt?: Date | string | null | undefined;
};

/**
 * Status yang ditampilkan di daftar. Pesanan yang lewat batas bayar sudah tidak bisa dibayar, walau penyapu
 * server belum sempat menghanguskannya (jalan tiap menit): daftar menulisnya ditutup, sama seperti popup.
 */
export function displayStatus(order: OrderLike, now: number): string {
	if (order.status !== "menunggu_bayar" || !order.expiresAt) return order.status;
	return new Date(order.expiresAt).getTime() <= now ? "hangus" : order.status;
}

/** Kode unik hanya dipakai jalur manual. Pesanan QRIS otomatis menyimpan 0, yang tidak berarti apa-apa bagi pembeli. */
export function showsUniqueCode(order: OrderLike): boolean {
	return order.uniqueCode > 0;
}
