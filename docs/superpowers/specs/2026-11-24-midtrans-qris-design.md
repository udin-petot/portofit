# Rancangan: Midtrans QRIS untuk PortoFit

Status: klien, webhook, jalur kredit, charge per pesanan, gambar QR, dan cron rekonsiliasi sudah dikerjakan (1 Des 2026). Sisa: aktivasi production Midtrans, lalu isi kunci dan tes transaksi nyata. Dibuat 24 Nov 2026.
Menggantikan keputusan 13 Nov 2026 "tanpa payment gateway" (`references/pembayaran.md`). Keputusan lama itu benar untuk saat itu; alasan berubahnya ada di bawah dan harus dibaca sebelum mengeksekusi.

## Kenapa berubah

Verifikasi manual punya satu cacat yang tidak bisa ditambal: pembeli yang membayar pukul 23.00 baru mendapat kredit pagi berikutnya, karena admin hanya memeriksa 06.00–22.00 WIB. Untuk produk Rp5.000–Rp49.000 yang seharusnya langsung terpakai, jeda 8 jam itu mahal. Gateway menghapus satu-satunya langkah manual itu, bukan menambah lapisan baru: uang masuk, webhook memanggil server, kredit dan kuitansi terbit sendiri.

Yang **tidak** diselesaikan gateway: harga, laporan keuangan, refund, dan pencairan dana. Itu tetap kerja manusia.

## Yang berubah untuk pembeli

|                  | sekarang                                    | sesudah                                |
| ---------------- | ------------------------------------------- | -------------------------------------- |
| QR               | satu gambar QRIS statis untuk semua pesanan | QR per pesanan, dibuat Midtrans        |
| nominal          | harga + kode unik 3 digit                   | harga pas                              |
| konfirmasi       | unggah bukti, admin cek manual              | otomatis lewat webhook                 |
| kredit masuk     | setelah admin verifikasi                    | dalam hitungan detik                   |
| uang ke rekening | detik                                       | H+2 settle, tarik setelah 3 hari kerja |

Jalur manual **tidak dihapus**. Kalau charge gagal (Midtrans mati, akun belum aktif, atau flag dimatikan), pesanan jatuh ke jalur lama apa adanya: QRIS statis, unggah bukti, admin verifikasi. Keduanya hidup berdampingan dan dibedakan kolom `provider`.

## Alur baru

1. `createOrder` membuat baris `billing_order` seperti sekarang: status `menunggu_bayar`, `expires_at = computeExpiry(now)` (30 menit, satu sumber angka di `expiry.ts`).
2. Kalau `MIDTRANS_ENABLED` dan kredensial ada, server memanggil `POST /v2/charge`:
   - `payment_type: "qris"`
   - `transaction_details.order_id` = `PF-<uuid pesanan>` (UUIDv7 36 karakter + prefix = 39, di bawah batas 50; hanya alfanumerik dan tanda hubung)
   - `transaction_details.gross_amount` = `total_idr` pesanan
   - `custom_expiry { order_time: <created_at dalam +0700>, expiry_duration: 30, unit: "minute" }`
   - `item_details` satu baris: nama paket, harga `amount_idr`, qty 1
3. Server menyimpan `provider = 'midtrans'`, `provider_order_id`, `provider_tx_id`, dan `qr_path`.
   Gambar QR diambil dari `actions[name=generate-qr-code-v2]` (versi berbingkai ASPI, lebih dikenali pembeli), lalu **disimpan ke storage sendiri**, bukan ditautkan langsung ke URL Midtrans. Alasannya dua: URL tindakan itu bisa menuntut Basic auth server key, dan tautan pihak ketiga di dalam popup membocorkan ID transaksi ke setiap pengguna yang membuka DevTools.
4. Popup merender `/api/billing/qr/<orderId>` (hanya pemilik pesanan, sama seperti bukti bayar). Kotak 240px, transisi QR → centang tidak berubah.
5. Pembeli membayar. Midtrans mengirim `POST /api/billing/midtrans/notification`.
6. Signature diverifikasi, `gross_amount` dicocokkan, lalu `settleOrder()` dijalankan dalam satu transaksi database:
   - `select ... for update` pada baris pesanan (mencegah webhook dan cron memberi kredit dua kali)
   - kredit per `billing_order_item`, `reason: purchase:<planCode>`, kunci `pg_advisory_xact_lock` per `userId:kind` — sama persis dengan `adminVerifyOrder`
   - `issueInvoice` (sudah idempoten: satu pesanan satu kuitansi)
   - `adminAudit` dengan `action: "order.settle"`, `actor_id` null, detail `{ source: "midtrans", transaction_id }`
   - status `lunas`, `verified_at` = waktu settlement, `verified_by` null
7. Popup yang sedang polling `billing.orderStatus` berubah sendiri jadi centang dalam ≤5 detik. Kuitansi dan email sudah diurus antrean `invoice_email` yang ada.

## Aturan status

| notifikasi Midtrans           | status pesanan                                     | catatan                                                                                                      |
| ----------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `pending`                     | tetap `menunggu_bayar`                             | jangan pernah menurunkan status                                                                              |
| `settlement`                  | `lunas`                                            | satu-satunya jalur kredit                                                                                    |
| `expire`                      | `hangus`                                           | sama seperti penyapu, idempoten                                                                              |
| `deny` / `cancel` / `failure` | `ditolak`, `rejection_reason = "ditolak_provider"` | pembeli membuat pesanan baru untuk mencoba lagi                                                              |
| `settlement` setelah `hangus` | `lunas`                                            | uangnya nyata; menolak memberi kredit berarti menahan uang orang. Dicatat di audit sebagai `late_settlement` |

Urutan notifikasi bisa terbalik. Aturan tunggal: **`lunas` tidak pernah diturunkan**, dan setiap transisi memakai `where status in (...)` supaya keputusan yang sudah diambil tidak ditimpa.

Penyapu wajib menutup transaksi pending di sisi Midtrans (`POST /v2/<provider_order_id>/expire`) sebelum menandai pesanan `hangus`. Penjadwal expire Midtrans diakui bisa telat beberapa menit, dan tanpa panggilan ini pembeli masih bisa memindai QR milik pesanan yang sudah kita hanguskan — uangnya masuk, kreditnya tidak.

## Skema database

Tambah ke `billing_order` (satu migrasi drizzle):

```sql
alter table billing_order
  add column provider text not null default 'manual',   -- 'manual' | 'midtrans'
  add column provider_order_id text unique,             -- order_id yang dikirim ke Midtrans
  add column provider_tx_id text,                       -- transaction_id Midtrans
  add column qr_path text;                              -- PNG QR di storage
create index billing_order_provider_status_index on billing_order (provider, status);
```

`unique_code` untuk pesanan gateway diisi **0** supaya nominal yang dibayar sama dengan harga paket; `total_idr = amount_idr`. Kode unik hanya berguna untuk mencocokkan mutasi bank, dan di jalur gateway pencocokan itu sudah dipegang `order_id`. Konsekuensi kecil: baris "kode unik" di kuitansi dan popup harus disembunyikan saat nilainya 0.

`payment_method` tetap seperti sekarang (`qris` | `wa`) dan hanya dipakai jalur manual.

## Berkas yang disentuh

| berkas                                                 | perubahan                                                                                                                                                                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/env/src/server.ts`                           | `MIDTRANS_ENABLED`, `MIDTRANS_MODE` (`sandbox`/`production`), `MIDTRANS_SERVER_KEY`, `MIDTRANS_SIGNATURE_SECRET` — semuanya opsional; tanpa kunci, aplikasi berjalan seperti sekarang                            |
| `packages/db/src/schema/billing.ts` + migrasi          | empat kolom di atas                                                                                                                                                                                              |
| `packages/api/src/features/billing/service.ts`         | `settleOrderInTx` — satu jalur kredit untuk tombol Verifikasi admin dan webhook; `createOrder` memanggil `chargeQris` setelah baris dibuat, gagal charge → tetap `provider = 'manual'` dan pesanan lama berjalan |
| `packages/api/src/features/billing/midtrans.ts` (baru) | klien tipis: `chargeQris`, `getStatus`, `expireTransaction`, `fetchQrImage`, `verifySignature`, `mapStatus`. Semua bisa diuji tanpa jaringan                                                                     |
| `apps/server/src/http/midtrans.ts` (baru)              | `POST /api/billing/midtrans/notification` — tanpa sesi, body limit 16 KB, selalu jawab 200 setelah signature valid                                                                                               |
| `apps/server/src/http/app.ts`                          | daftarkan route di atas                                                                                                                                                                                          |
| `apps/server/src/http/order-expiry.ts`                 | setelah menyapu, panggil rekonsiliasi untuk pesanan gateway yang masih `menunggu_bayar`                                                                                                                          |
| `apps/web/src/features/billing/qr-morph.tsx`           | `src` dari pesanan (`/api/billing/qr/<id>`), bukan `QRIS_IMAGE_PATH`; konstanta tetap dipakai jalur manual                                                                                                       |
| `apps/web/src/features/billing/payment-dialog.tsx`     | sembunyikan unggah bukti, teks "bayar sampai tiga digit terakhir", dan baris kode unik saat `provider = 'midtrans'`                                                                                              |
| `apps/web/src/features/billing/config.ts`              | `ORDER_STATUS_TONE` tidak berubah; tambah label alasan `ditolak_provider`                                                                                                                                        |

`payment-phase.ts`, `expiry.ts`, `sweep.ts`, `credit-summary.ts`, dan seluruh alur kuitansi **tidak berubah**. Statusnya sudah cukup untuk menggambarkan semua keadaan baru.

## Keamanan

- Verifikasi signature: `SHA512(order_id + status_code + gross_amount + SignatureSecretKey)`, dibandingkan constant-time. Sejak 28 Okt 2026 Midtrans memisahkan **Signature Secret Key** dari Server Key; akun baru wajib memakai yang pertama. Memakai Server Key akan gagal di akun baru dan lolos di akun lama — persis jenis bug yang tidak ketahuan saat uji sandbox akun sendiri.
- `gross_amount` dari notifikasi harus sama dengan `total_idr` pesanan yang ditunjuk `order_id`. Nominal beda = tolak, jangan kredit.
- Endpoint notifikasi tanpa autentikasi sesi, jadi: body limit kecil, tolak `content-type` selain JSON, dan jangan pernah menulis isi body mentah ke log (berisi signature).
- Server key tidak boleh masuk bundle web. Popup hanya memanggil endpoint kita sendiri.
- Kunci aktif hanya di `.env` VPS (mode 600), bukan di repo.

## Konfigurasi di dashboard Midtrans

- Payment Notification URL: `https://www.portofit.tech/api/billing/midtrans/notification` — diisi terpisah untuk sandbox dan production.
- Metode aktif: **QRIS saja** dulu. GoPay, VA, dan kartu ditambahkan belakangan; tiap metode menambah biaya tetap yang tidak masuk di harga Rp5.000.
- Traefik sudah TLS 1.2+, dan endpoint kita publik tanpa header khusus — dua syarat yang disebut Midtrans.

## Langkah akun (dikerjakan pemilik, bukan agen)

Akun Midtrans sudah dibuat sejak semester 4 (sebelum 28 Okt 2026), jadi yang dikerjakan adalah memeriksa dan melengkapinya, bukan mendaftar dari nol.

**NPWP tidak diperlukan untuk QRIS.** Halaman resmi Midtrans menyebut bisnis individu cukup KTP, dan "NPWP diperlukan apabila ingin mengaktifkan metode pembayaran selain GoPay, QRIS, dan bank transfer". Karena yang dipakai hanya QRIS, KTP cukup. Kalau suatu saat NPWP dibutuhkan, NPWP orang pribadi = NIK dan aktivasinya gratis lewat Coretax.

Periksa berurutan di dashboard (MAP):

1. **Banner oranye "Satu langkah lagi"** — kalau masih ada, registrasi belum selesai; unggah KTP dan data bisnis dulu. Akun tanpa ini tetap di sandbox dan belum bisa menerima uang sungguhan.
2. **Environment Production**: pastikan QRIS ada di daftar metode aktif. Paket standar sesudah aktivasi mencakup VA (Permata/BNI/BRI/Mandiri), GoPay, dan QRIS.
3. **Nama bisnis dan rekening pencairan** harus atas nama sendiri, sama persis dengan KTP. Akun lama yang didaftarkan dengan nama lain membuat pencairan tertahan.
4. **Settings → Access Keys → tab Payment.** Isinya Merchant ID, Client Key, Server Key, dan Signature Secret Key. Bagian **BI SNAP** di halaman itu bukan untuk menerima pembayaran — itu standar BI untuk transfer/disbursement, tidak dipakai di sini.
   - Server Key harus **di-generate** (maksimal 10 per akun, nilainya hanya tampil sekali). Beri permission **Core API = Write** dan **Expire transaction = Write**; sisanya None. Tanpa Core API Write, `/charge` dijawab 403.
   - Akun yang dibuat sebelum 28 Okt 2026 tidak bisa lagi menampilkan Server Key lamanya. Generate baru, jangan cari yang lama.
   - Signature Secret Key ada di halaman yang sama dan bisa dilihat ulang; itu yang dipakai memverifikasi notifikasi.
   - Kunci hanya masuk `.env`, jangan pernah ke chat atau repo.
5. **Core API production harus diajukan aktivasi** lewat form yang ditautkan dokumentasi. Sandbox aktif sendiri, jadi integrasi bisa dibangun dan diuji lebih dulu.
6. Isi notification URL di kedua environment: `https://www.portofit.tech/api/billing/midtrans/notification`.

## Uji

Sandbox (tanpa uang):

- charge Rp5.000 → QR tampil di popup, `provider_order_id` tersimpan
- simulator settlement → kredit masuk sekali, kuitansi terbit, popup jadi centang
- simulator expire → `hangus`, email hangus terkirim
- kirim notifikasi yang sama dua kali → saldo tidak bertambah dua kali
- kirim signature salah → 200 tanpa efek, ada baris log penolakan
- kirim `gross_amount` beda → ditolak, tidak ada kredit

Unit test (tanpa jaringan): `verifySignature`, `mapStatus`, `settleOrder` dengan dependensi tiruan (pola yang sudah dipakai `sweepOrders`), termasuk kasus settlement setelah hangus.

Produksi: satu transaksi Rp5.000 sungguhan dengan akun QA, lalu bandingkan `billing_credit_ledger` dan `invoice` sebelum-sesudah. Jangan hapus baris; catat nomor kuitansi ujinya seperti prosedur di `references/kuitansi.md`.

## Rollout

1. Kode masuk dengan `MIDTRANS_ENABLED=false`. Tidak ada perilaku yang berubah, bisa dites di CI.
2. Sandbox nyala di lingkungan lokal/VPS untuk QA popup.
3. Production nyala untuk QRIS saja. Manual tetap jadi fallback otomatis kalau charge gagal.
4. Sesudah dua minggu tanpa insiden, pertimbangkan GoPay atau VA — bukan sebelum itu.

## Biaya dan uang

- QRIS 0,7% per transaksi berhasil di halaman biaya Midtrans (termasuk PPN). Sejak 1 Okt 2026 Bank Indonesia menetapkan MDR QRIS 0% untuk transaksi sampai Rp100.000, jadi seluruh paket PortoFit (maks Rp49.000) seharusnya jatuh di 0% — angka finalnya dikonfirmasi saat onboarding, jangan dijanjikan ke pembeli.
- Tidak ada biaya setup, tidak ada biaya bulanan, tidak ada minimum transaksi.
- Pencairan: settle H+2, bisa ditarik setelah 3 hari kerja, minimum Rp10.000, tanpa biaya.
- Efek ke laporan KWU: uang tidak lagi masuk rekening pada detik pembayaran. Bukti transaksi yang dipakai laporan sekarang adalah kuitansi PortoFit + mutasi pencairan Midtrans, bukan tangkapan layar transfer pembeli.

## Risiko

| risiko                                                | penanganan                                                                                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Akun lama belum lolos aktivasi production             | bangun dan uji di sandbox lebih dulu; manual tetap jalan sampai akun hidup                                                    |
| Aktivasi Core API production lambat                   | manual tetap jalan; rollout fase 3 menunggu, bukan memblokir                                                                  |
| Webhook tidak sampai                                  | cron rekonsiliasi memanggil `GET /v2/<order_id>/status` untuk pesanan gateway yang masih menunggu                             |
| `order_id` bentrok saat charge ulang                  | satu pesanan satu `provider_order_id`; charge ulang memakai akhiran `-2`, `-3` dan disimpan sebagai baris baru, bukan menimpa |
| Popup kehilangan identitas visual                     | tidak memakai Snap; QR tetap di kotak 240px yang sama, hanya sumber gambarnya berubah                                         |
| Pembeli memakai tautan QR lama setelah pesanan hangus | Midtrans menolak QR kedaluwarsa; pesanan baru membuat QR baru                                                                 |

## Yang sengaja tidak dikerjakan

- Snap / halaman pembayaran hosted: mengganti popup yang sudah dibangun dan butuh client key di browser.
- VA, kartu, PayLater, GoPay: biaya tetapnya memakan paket Rp5.000.
- Auto-refund lewat Midtrans: refund tetap manual lewat koreksi kredit admin.
- Menghapus jalur manual: justru jadi fallback dan sumber bukti kalau gateway bermasalah.

## Sumber (dibaca 24 Nov 2026)

- `docs.midtrans.com/reference/qris` — bentuk charge dan status QRIS
- `docs.midtrans.com/docs/https-notification-webhooks` — signature, idempotensi, retry
- `docs.midtrans.com/docs/access-keys` — Signature Secret Key terpisah sejak 28 Okt 2026
- `docs.midtrans.com/docs/coreapi-advanced-features` — `custom_expiry`, aktivasi Core API production
- `docs.midtrans.com/docs/apa-saja-dokumen-legalitas-yang-diperlukan-untuk-registrasi-akun-midtrans` — daftar dokumen per entitas
- `midtrans.com` (FAQ dokumen) — NPWP hanya untuk metode selain GoPay, QRIS, dan transfer bank
- `docs.midtrans.com/docs/bagaimana-cara-saya-mulai-menggunakan-midtrans-untuk-menerima-pembayaran-bagaimana-cara-saya-mulai-menggunakan-midtrans-untuk-menerima-pembayaran` — VA, GoPay, dan QRIS aktif begitu registrasi selesai
- `docs.midtrans.com/docs/bagaimana-cara-mencairkan-dana-saya` — pencairan H+3 kerja, min Rp10.000, tanpa biaya
- `midtrans.com/id/biaya` — QRIS 0,7%, tanpa biaya setup/bulanan
