import { SUPPORT_WHATSAPP_URL } from "@reactive-resume/utils/support-faq";
/**
 * The page's content, kept out of the route file so the build can prerender it (features/homepage/prerender.tsx)
 * without the router. The route renders the same component once the app mounts.
 */
import { LegalList, LegalPage, LegalSection } from "@/features/legal/page";

export function RefundPage() {
	return (
		<LegalPage
			title="Kebijakan Pengembalian Dana"
			summary="Kredit yang belum terpakai dapat dikembalikan dalam 7 hari setelah pembayaran diterima. Kredit yang sudah terpakai tidak dapat dikembalikan kecuali tindakan gagal karena kesalahan sistem."
			updated="1 Desember 2026"
		>
			<LegalSection title="1. Kredit yang belum terpakai">
				<p>
					Jika pembayaran sudah diterima dan kredit belum terpakai, ajukan pengembalian dalam 7 hari kalender sejak
					pembayaran. Kredit yang sudah dipakai untuk menyalin CV, menyiapkan briefing, atau tindakan berbayar lain
					tidak dapat dikembalikan. Saat pengembalian diproses, kredit dari pesanan tersebut ditarik kembali dari saldo.
				</p>
			</LegalSection>

			<LegalSection title="2. Pembayaran QRIS">
				<p>
					Pembayaran QRIS per pesanan diverifikasi otomatis dan QR-nya berlaku 60 menit mengikuti penyedia QRIS; kalau
					tidak dibayar sampai batas itu, pesanan hangus sendiri dan tidak ada dana yang terpotong. Pesanan jalur manual
					berlaku 30 menit. Kredit baru masuk setelah pembayaran benar-benar diterima, dan pesanan yang sudah dibayar
					tidak bisa dibatalkan lewat situs — ajukan lewat WhatsApp.
				</p>
			</LegalSection>

			<LegalSection title="3. Kesalahan sistem">
				<LegalList
					items={[
						"Kredit terpakai tetapi tindakan gagal: laporkan nomor pesanan dan waktu kejadian. Setelah kami periksa, kredit kembali ke saldo.",
						"Pembayaran jelas dilakukan dua kali untuk pesanan yang sama: kelebihan dikembalikan atau dijadikan kredit, mana yang kamu pilih.",
						"Kamu mentransfer lebih dari total pesanan: selisihnya dikembalikan setelah pesanan diverifikasi.",
					]}
				/>
			</LegalSection>

			<LegalSection title="4. Yang tidak ditanggung">
				<LegalList
					items={[
						"Kredit terpakai meski keluaran AI tidak sesuai harapan. Keluaran AI adalah draf dan harus diperiksa sebelum dipakai.",
						"Lamaran ditolak perusahaan, undangan yang tidak pernah datang, atau tidak mendapat pekerjaan.",
						"Perubahan harga setelah pembelian.",
						"Pembayaran yang tidak terverifikasi atau bukti yang tidak cocok.",
					]}
				/>
			</LegalSection>

			<LegalSection title="5. Cara mengajukan">
				<p>
					Kirim pesan WhatsApp ke{" "}
					<a
						href={SUPPORT_WHATSAPP_URL}
						className="font-medium text-accent-text underline-offset-4 hover:underline"
						rel="noreferrer"
						target="_blank"
					>
						081939948769
					</a>{" "}
					dengan email akun, nomor pesanan atau kode unik, tanggal pembayaran, dan alasan singkat. Sertakan bukti
					transfer bila diminta.
				</p>
			</LegalSection>

			<LegalSection title="6. Waktu proses">
				<p>
					Kami membalas dalam 3 hari kerja dan menyelesaikan pengembalian yang disetujui dalam 7 hari kerja. Uang
					dikirim ke rekening bank atau dompet digital yang kamu sebutkan. Biaya transfer bank kami tanggung kecuali
					data rekening yang diberikan salah.
				</p>
			</LegalSection>

			<LegalSection title="7. Pembayaran tidak cocok">
				<p>
					Jika bukti pembayaran tidak cocok, pesanan ditolak dan tidak ada kredit yang masuk. Kamu dapat membayar ulang
					dengan nominal yang benar atau menghubungi WhatsApp untuk peninjauan.
				</p>
			</LegalSection>

			<LegalSection title="8. Perubahan kebijakan">
				<p>
					Kebijakan ini dapat diperbarui. Permintaan yang diajukan sebelum tanggal perubahan mengikuti kebijakan yang
					berlaku saat pembayaran diverifikasi.
				</p>
			</LegalSection>

			<LegalSection title="9. Bantuan lain">
				<p>
					Pertanyaan lain soal pembayaran dan kredit ada di halaman{" "}
					<a href="/bantuan" className="font-medium text-accent-text underline-offset-4 hover:underline">
						Bantuan
					</a>
					.
				</p>
			</LegalSection>
		</LegalPage>
	);
}
