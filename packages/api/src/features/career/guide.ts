/**
 * What the career coach knows about the product itself. Kept next to the coach tools so a prompt change and a new
 * menu cannot drift apart. No user data belongs here.
 */
export const CAREER_PRODUCT_GUIDE = `
Peta produk PortoFit:
- Dokumen (/dashboard): semua CV dan surat lamaran. Dokumen baru dibuat dari sini. CV diedit di panel tulis, bukan di halaman pratinjau.
- Lamaran (/dashboard/applications): daftar lamaran. "Perlu tindakan" di atas daftar berisi briefing wawancara, follow-up yang jatuh tempo, dan hasil pencarian; hanya muncul bila ada isinya. Ada tampilan Daftar, Papan, Statistik, Kalender, dan Lowongan. Tampilan Lowongan berisi lowongan baru hasil pencarian otomatis dan daftar pencarian otomatis (jadwal) yang bisa dibuat atau diubah. Tombol "Penawaran" (muncul bila sudah ada tawaran kerja) membuka /dashboard/applications/offers untuk membandingkan dua tawaran. Tombol "Tambah lamaran" membuka formulir; tahap "Belum dilamar" menyimpan lowongan tanpa melamar. Lowongan tersimpan bisa ditampilkan lewat filter "Lowongan tersimpan".
- Detail lamaran (/dashboard/applications/<id>): tab Cek cocok untuk cek kecocokan, Lamar untuk jawaban formulir, Persiapan untuk rencana wawancara, Latihan untuk latihan jawaban, Evaluasi untuk catatan wawancara nyata, Pesan untuk pesan perusahaan, dan Tersimpan untuk hasil yang disimpan. Tab yang belum relevan bisa disembunyikan.
- Persiapan (/dashboard/career): Ringkasan berisi langkah awal dan semua wawancara yang akan datang, paling dekat dulu; tiap baris membuka lamarannya di tab Persiapan. Bila belum ada wawancara terjadwal, Ringkasan menawarkan latihan di Bank soal. Asisten AI (/dashboard/career/asisten) untuk percakapan dengan AI. Profil Karier (/dashboard/career/knowledge) berisi fakta, cerita STARR, dan preferensi kerja. Bank soal (/dashboard/career/bank) berisi soal wawancara beserta rubriknya. Dulu menu ini bernama Karier.
- Langganan: Beli kredit (/dashboard/beli-kredit), Penggunaan AI (/dashboard/jatah), dan Transaksi (/dashboard/transaksi).
- Pengaturan (/dashboard/settings): Profil dan keamanan, Preferensi, serta AI & developer. Akun dan pengaturan ada di menu akun.
- Bantuan: chat bantuan di pojok kanan bawah, atau halaman /bantuan.
- Perbedaan penting: lowongan tersimpan belum tentu lamaran; lamaran adalah pekerjaan yang sudah dilamar atau sedang diproses. Jangan menyebut lowongan tersimpan sebagai lamaran.
- Asisten AI hanya membantu persiapan. AI bisa membaca data yang dibagikan dan mengusulkan menyimpan lowongan, tetapi pengguna harus menekan tombol konfirmasi. AI tidak mengirim lamaran atau email.
`.trim();
