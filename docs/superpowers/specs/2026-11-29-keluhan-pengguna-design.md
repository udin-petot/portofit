# Keluhan pengguna PortoFit — desain perbaikan

**Tanggal:** 29 November 2026
**Status:** rancangan, menunggu persetujuan sebelum implementasi
**Sumber:** empat keluhan teman pengguna, dicek ke kode dan situs live pada 29 November 2026.

## 1. Masalah dan bukti

| #   | Keluhan                                   | Bukti                                                                                                                                                                                                                                                                           | Akar                                                                                          |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1   | Bisa daftar dengan alamat Gmail sembarang | `packages/auth/src/config.ts:302` memasang `requireEmailVerification: false`; verifikasi dikirim lewat `sendOnSignUp` tetapi tidak diwajibkan. Banner dashboard hanya mengingatkan.                                                                                             | Kebijakan verifikasi longgar, ditambah ekspektasi bahwa hanya Google/GitHub yang tersedia.    |
| 2   | Template tidak rapi dan bahasanya campur  | `/templates`: UI Indonesia, tetapi 28 gambar preview memakai CV Inggris (David Kowalski, Game Developer). `/templates/<id>` merender `sampleResumeData` ber-locale `en-US`.                                                                                                     | Preview memakai sample Inggris, bukan sample Indonesia yang sudah dipakai untuk dokumen baru. |
| 3   | Pembayaran terasa ribet                   | QRIS statis, nominal + kode unik, unggah bukti, admin memeriksa manual. Copy ada, tetapi tidak berurutan dan tombol unggah baru terlihat setelah QR.                                                                                                                            | Tidak ada payment gateway; panduan tidak menjelaskan langkah setelah scan.                    |
| 4   | Beranda ngelag saat scroll                | Lighthouse mobile live: performa 71, TBT 1.980 ms, main thread 6,0 s, Style & Layout 1,9 s. Halaman 21.847 px = 25,9 layar di 390×844, 7 scene pinned, 2.052 node, dua layer `filter: blur(28px)` (satu fixed dan dianimasikan 90 detik), header `backdrop-filter: blur(10px)`. | Fixed blur besar + penulisan `--p` dan pengukuran layout setiap frame.                        |

### Audit 28 template dengan sample Indonesia

Semua template dirender dengan `indonesianSampleResumeData` dan judul bagian dari `section-title-catalog.json` locale `id-ID`. Hasil terukur:

- 28 dari 28 template menghasilkan **satu halaman**.
- Isi halaman terakhir 54–94 persen; tidak ada halaman sebelum halaman terakhir di bawah 50 persen.
- Lebar teks 539–567 pt dari 595 pt; tidak ada kolom sempit atau halaman sobek.
- Empat template yang tampak cacat di contact sheet resolusi rendah (compact, kakuna, lapras, smeargle) diperiksa ulang pada ukuran penuh: tidak ada teks terpotong, tumpang tindih, atau kolom meluber.

Kesimpulan: keluhan "tidak rapi" bukan cacat layout yang terukur. Penyebab yang paling kuat adalah preview berbahasa Inggris yang ditampilkan di UI Indonesia. Desain ulang 28 template tidak dibenarkan oleh bukti.

## 2. Keputusan

1. **Verifikasi email diwajibkan sejak daftar.** Pengguna harus mengklik link verifikasi sebelum bisa masuk. Google/GitHub tetap langsung masuk karena penyedia sudah menyatakan email terverifikasi.
2. **Pembayaran memakai panduan manual dulu.** Midtrans QRIS tidak dikerjakan pada gelombang ini; rancangannya tetap tersimpan di `2026-11-24-midtrans-qris-design.md`.
3. **Performa beranda dioptimalkan tanpa mengubah cerita.** Tujuh scene pinned tetap ada; yang dibuang biaya render-nya, bukan isinya. Ukur sebelum dan sesudah.
4. **Template diaudit, bukan didesain ulang.** Ganti preview ke sample Indonesia; perbaiki hanya cacat yang terukur.

## 3. Konsekuensi verifikasi wajib

- `signUp.email` tidak lagi membuat sesi. Setelah daftar, pengguna melihat panel "Cek email" dan harus memverifikasi lalu masuk.
- `autoSignInAfterVerification` tetap `false`. Klik link tidak boleh memberi sesi kepada orang yang tidak memilih password.
- `sendOnSignIn: true`: percobaan masuk dengan email belum terverifikasi mengirim link baru.
- Akun lama yang belum terverifikasi akan diminta verifikasi pada login berikutnya. Tidak perlu migrasi data.
- Pendaftaran dengan email yang sudah terdaftar mengembalikan sukses generik (anti-enumerasi) tetapi tidak mengirim email baru. Panel harus menyediakan jalan ke "Masuk" dan "Lupa password".
- **Guest login:** transfer dokumen tamu bergantung pada `onLinkAccount`, yang hanya berjalan bila ada sesi baru. Karena signup tidak lagi membuat sesi, alur tamu → daftar → verifikasi → masuk wajib diuji. Bila dokumen tidak pindah, pilih salah satu: matikan guest login selama kebijakan ketat, atau bangun transfer setelah login pertama.
- **SMTP menjadi jalur kritis.** Jangan mengaktifkan flag sebelum kirim percobaan ke Gmail dan Outlook berhasil masuk kotak utama.

## 4. Non-goals

- Tidak menyelesaikan Midtrans pada gelombang ini.
- Tidak mendesain ulang 28 template.
- Tidak menambah fitur baru.
- Tidak mengubah harga, paket, atau isi kredit.
- Tidak mengubah tampilan visual beranda selain menghapus efek blur di layar kecil.

## 5. Ukuran keberhasilan

- **Daftar:** akun baru tidak bisa membuka dashboard sebelum verifikasi; setelah verifikasi bisa masuk; email tiba kurang dari 60 detik di Gmail dan Outlook.
- **Bayar:** tiga penguji di layar 390 px dapat menyebut langkah berikutnya setelah membayar tanpa dibantu.
- **Template:** 28 preview berbahasa Indonesia; tidak ada halaman di bawah 50 persen isi; tidak ada teks terpotong.
- **Performa:** p95 frame saat scroll di bawah 33 ms pada throttle CPU 6×; tidak ada long task di atas 200 ms selama scroll; Lighthouse mobile minimal 80; TBT turun minimal 30 persen dari 1.980 ms. Skor TBT dan kelancaran scroll diukur terpisah karena penyebabnya berbeda.

## 6. Urutan

1. **Panduan bayar** — kecil, mandiri, bisa deploy sendiri.
2. **Verifikasi wajib** — konfigurasi, UX, tes, dan preflight SMTP.
3. **Preview template Indonesia** — render 28 gambar dari sample Indonesia.
4. **Performa beranda** — hapus blur di layar kecil, rapikan engine scroll, ukur.
5. **Deploy dan verifikasi** — satu kali di akhir, dengan pemeriksaan per halaman.
