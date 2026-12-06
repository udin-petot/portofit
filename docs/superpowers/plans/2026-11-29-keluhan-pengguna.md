# Perbaikan keluhan pengguna PortoFit — rencana kerja

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menutup empat keluhan pengguna tanpa menambah fitur baru: verifikasi email wajib, preview template berbahasa Indonesia, panduan pembayaran manual yang jelas, dan scroll beranda yang lancar di ponsel.

**Architecture:** Empat perubahan independen. Verifikasi menyentuh konfigurasi Better Auth dan dua halaman auth; template menyentuh pipeline preview PDF dan satu rute; pembayaran menyentuh popup dan daftar paket; performa menyentuh CSS beranda dan engine scroll. Tidak ada perubahan skema database.

**Tech Stack:** TanStack Start, React 19, Better Auth 1.7, Lingui, Forme PDF, Vitest, Playwright, Lighthouse, PyMuPDF.

**Spec:** `docs/superpowers/specs/2026-11-29-keluhan-pengguna-design.md`

## Global Constraints

- Tidak ada dependensi runtime baru.
- Semua teks UI baru lewat Lingui; jalankan `pnpm lingui:extract` sebelum build dan isi `apps/web/locales/id-ID.po`.
- Jangan mengubah harga, paket, atau isi kredit.
- Jangan menyentuh jalur Midtrans yang belum di-commit.
- Deploy mengikuti `references/deploy-dan-operasi.md`: hentikan `portofit-guard.timer` sebelum recreate, nyalakan lagi setelah sehat.
- Setiap task harus lolos `pnpm lint`, typecheck paket yang disentuh, dan tes terkait sebelum commit.
- Jangan mengklaim hasil visual tanpa tangkapan layar 1440 dan 390.

## Review Focus

- **Daftar dengan email yang sudah terdaftar:** pesan tidak boleh membocorkan apakah email itu ada; jalur "Masuk" dan "Lupa password" harus terlihat.
- **Tamu dengan dokumen:** tamu membuat dokumen → daftar → verifikasi → masuk. Dokumen harus ikut pindah; kalau tidak, perilakunya harus dijelaskan, bukan hilang diam-diam.
- **SMTP mati atau lambat:** signup tidak boleh menjadi jalan buntu; panel "Cek email" harus menyediakan kirim ulang dan kontak bantuan.
- **Pembayaran di 390 px:** tiga langkah, QR, dan tombol unggah harus muat tanpa mendorong tombol keluar layar; tombol unggah tetap terlihat sebelum QR digulir.
- **Scroll di CPU 6×:** tidak ada frame di atas 50 ms; cerita dan urutan scene tidak berubah.

---

### Task 1: Panduan pembayaran manual

**Files:**

- Create: `apps/web/src/features/billing/payment-steps.tsx`
- Create: `apps/web/src/features/billing/payment-steps.test.tsx`
- Modify: `apps/web/src/features/billing/payment-dialog.tsx` (blok `waiting`, sekitar baris 187–254)
- Modify: `apps/web/src/features/billing/pricing.tsx` (`HowToPay`, sekitar baris 208–263)
- Modify: `apps/web/locales/id-ID.po`

**Interfaces:**

- Produces: `export function PaymentSteps(): ReactNode` — daftar bernomor tiga langkah, tanpa props.
- Consumes: tidak ada.

- [ ] **Step 1: Tulis tes yang gagal untuk `PaymentSteps`**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
// apps/web/src/features/billing/payment-steps.test.tsx
// @vitest-environment happy-dom
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { PaymentSteps } from "./payment-steps";

i18n.loadAndActivate({ locale: "id", messages: {} });

describe("PaymentSteps", () => {
  it("menyebut scan, simpan bukti, lalu unggah", () => {
    render(
      <I18nProvider i18n={i18n}>
        <PaymentSteps />
      </I18nProvider>,
    );
    expect(screen.getByText(/Scan QR di bawah/i)).toBeTruthy();
    expect(screen.getByText(/simpan bukti bayar/i)).toBeTruthy();
    expect(screen.getByText(/unggah buktinya/i)).toBeTruthy();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal karena modul belum ada**

Run: `pnpm --filter web exec vitest run src/features/billing/payment-steps.test.tsx`
Expected: FAIL `Failed to resolve import "./payment-steps"`.

- [ ] **Step 3: Buat `PaymentSteps`**

Tiga item `<li>` dalam `<ol>` dengan kelas `grid gap-1.5 text-left text-xs leading-5 text-ink-2`. Setiap item memakai `<Trans>` dengan teks berikut:

1. `Scan QR di bawah dengan aplikasi bank atau e-wallet yang mendukung QRIS.`
2. `Bayar pas sampai tiga digit terakhir, lalu simpan bukti bayar.`
3. `Kembali ke halaman ini dan unggah buktinya. Admin memeriksa 06.00–22.00 WIB.`

Bungkus dengan `<div className="rounded-lg border border-line bg-sunken px-3 py-2.5">`. Nomor dibuat dengan `list-decimal ps-4` pada `<ol>`, bukan ikon.

- [ ] **Step 4: Jalankan tes, pastikan lolos**

Run: `pnpm --filter web exec vitest run src/features/billing/payment-steps.test.tsx`
Expected: PASS.

- [ ] **Step 5: Pasang di popup pembayaran**

Di `payment-dialog.tsx`, render `<PaymentSteps />` **di atas** `<QrMorph phase={phase} />` pada blok `waiting`. Ganti label tombol unggah dari `Upload payment proof` menjadi `Already paid? Upload the proof` (msgid Inggris; terjemahan Indonesia `Sudah bayar? Unggah bukti`). Pertahankan label `Uploading the proof…` saat `proof.isPending`.

- [ ] **Step 6: Perjelas `HowToPay` yang terlipat di ponsel**

Di `pricing.tsx`, bagian `collapsible && narrow`: ganti teks `<summary>` dari `How to pay` menjadi `Cara bayar: scan, unggah bukti, lalu diperiksa admin`. Isi langkahnya tetap; ubah langkah 3 agar menyebut jendela yang sama:

`3. Upload the proof in the same window. Credits land once an admin checks it, 06.00–22.00 WIB.`

Dengan begitu urutan tetap terbaca meskipun bagian itu tidak dibuka.

- [ ] **Step 7: Extract dan isi terjemahan**

Run: `pnpm lingui:extract`
Isi `msgstr` Indonesia untuk string baru di `apps/web/locales/id-ID.po`.

- [ ] **Step 8: Verifikasi visual**

Jalankan web, buka popup pembayaran di 390×844 dan 1440×900. Di 390, ketiga langkah, QR, dan tombol unggah harus terlihat tanpa menggulir keluar layar. Buka `/dashboard/beli-kredit` di 390 dan pastikan summary terlipat sudah menyebut urutan scan → unggah → diperiksa. Simpan tangkapan layar.

- [ ] **Step 9: Commit**

```bash
git add apps/web/src/features/billing apps/web/locales/id-ID.po
git commit -m "feat(billing): urutkan langkah bayar manual dan jelaskan pemeriksaan admin"
```

---

### Task 2: Verifikasi email wajib

**Files:**

- Modify: `packages/auth/src/config.ts` (sekitar baris 297–355)
- Create: `apps/web/src/features/auth/components/check-email-panel.tsx`
- Create: `apps/web/src/features/auth/components/check-email-panel.test.tsx`
- Modify: `apps/web/src/features/auth/pages/register.tsx`
- Modify: `apps/web/src/features/auth/pages/login.tsx`
- Modify: `apps/web/src/features/auth/components/verify-email-banner.tsx` (hanya bila copy perlu disesuaikan)
- Test: `apps/server/src/http/auth.test.ts` (tambahan kasus bila harness memungkinkan)
- Modify: `apps/web/locales/id-ID.po`

**Interfaces:**

- Produces: `export function CheckEmailPanel({ email, onResend }: { email: string; onResend: () => Promise<void> }): ReactNode` — panel "Cek email" dengan tombol kirim ulang.
- Consumes: `authClient.signUp.email`, `authClient.signIn.email`, `authClient.sendVerificationEmail` dari `@/libs/auth/client`.

**Preflight (operasional, lakukan sebelum mengubah kode):**

- [ ] Kirim email verifikasi percobaan dari produksi ke satu Gmail dan satu Outlook. Pastikan masuk kotak utama dalam 60 detik. Bila gagal, **hentikan task ini** dan perbaiki Resend/domain dulu.
- [ ] Pastikan `smtpEnabled` benar di produksi. Buka Settings → Account dengan akun uji; banner verifikasi harus menampilkan tombol kirim, bukan pesan "Email delivery isn't set up".

- [ ] **Step 1: Ubah konfigurasi Better Auth**

Di `emailAndPassword`: `requireEmailVerification: true`. Di `emailVerification`: tambah `sendOnSignIn: true` dan `expiresIn: 60 * 60 * 24`. Biarkan `autoSignInAfterVerification: false` dan `sendOnSignUp: true`.

- [ ] **Step 2: Tulis tes yang gagal untuk `CheckEmailPanel`**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
// apps/web/src/features/auth/components/check-email-panel.test.tsx
// @vitest-environment happy-dom
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { CheckEmailPanel } from "./check-email-panel";

i18n.loadAndActivate({ locale: "id", messages: {} });

describe("CheckEmailPanel", () => {
  it("menampilkan alamat dan memanggil kirim ulang", () => {
    const onResend = vi.fn().mockResolvedValue(undefined);
    render(
      <I18nProvider i18n={i18n}>
        <CheckEmailPanel email="a@b.c" onResend={onResend} />
      </I18nProvider>,
    );
    expect(screen.getByText(/Cek email kamu/i)).toBeTruthy();
    expect(screen.getByText(/a@b\.c/)).toBeTruthy();
    fireEvent.click(screen.getByText(/Kirim ulang link/i));
    expect(onResend).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 3: Jalankan tes, pastikan gagal karena modul belum ada**

Run: `pnpm --filter web exec vitest run src/features/auth/components/check-email-panel.test.tsx`
Expected: FAIL `Failed to resolve import "./check-email-panel"`.

- [ ] **Step 4: Buat `CheckEmailPanel` dan ubah halaman daftar**

Panel berisi:

- Judul: `Cek email kamu`
- Kalimat: `Kami mengirim link verifikasi ke {email}. Klik link itu, lalu masuk.`
- Tombol: `Kirim ulang link` → memanggil `onResend`
- Tautan: `Sudah verifikasi? Masuk` ke `/auth/login`
- Catatan: `Kalau alamat ini sudah terdaftar, tidak ada email baru. Coba masuk atau pakai Lupa password.`

Di `register.tsx`, tambah state `sentTo: string | null`. Ubah panggilan `signUp.email` agar memakai `callbackURL: "/auth/login"` (bukan `/dashboard`). Bila `signUp.email` tidak mengembalikan error, set `sentTo` ke email yang diketik dan **return** sebelum `invalidateQueries`/`navigate`. Render `CheckEmailPanel` dengan `onResend` yang memanggil `authClient.sendVerificationEmail({ email: sentTo, callbackURL: "/auth/login" })`. Jangan menampilkan panel ini untuk alur OAuth continuation; bila `createPrompt` aktif dan tidak ada sesi, tampilkan pesan bahwa verifikasi email diperlukan sebelum melanjutkan.

- [ ] **Step 5: Tangani login sebelum verifikasi**

Di `login.tsx`, bila `result.error.code === "EMAIL_NOT_VERIFIED"` (atau status 403 dengan pesan yang sama), tampilkan `Alert` di atas formulir: `Email ini belum diverifikasi. Kami mengirim link baru; cek inbox.` plus tombol `Kirim ulang link`. Jangan hanya memakai toast, karena toast hilang sebelum pengguna sempat membaca.

- [ ] **Step 6: Tes alur auth**

Tambahkan kasus di `apps/server/src/http/auth.test.ts` bila harness-nya memakai database uji:

1. Signup email/password mengembalikan `token: null` dan tidak membuat sesi.
2. Login sebelum verifikasi ditolak dengan `EMAIL_NOT_VERIFIED`.
3. Setelah `emailVerified: true`, login berhasil.

Bila harness tidak mendukung, catat pengujian manual di laporan task dan jangan mengklaim tes otomatis.

- [ ] **Step 7: Tes transfer dokumen tamu**

Jalankan manual di lingkungan lokal:

1. Masuk sebagai tamu, buat satu resume.
2. Daftar dengan email sungguhan.
3. Buka link verifikasi, lalu masuk.
4. Periksa apakah resume tamu pindah ke akun baru.

Bila tidak pindah, **hentikan** dan pilih salah satu: matikan `FLAG_ENABLE_GUEST_LOGIN` selama kebijakan ketat, atau bangun transfer setelah login pertama. Jangan deploy dengan dokumen tamu hilang diam-diam.

- [ ] **Step 8: Extract, terjemahkan, verifikasi visual**

Run `pnpm lingui:extract`, isi `id-ID.po`, lalu tangkap layar panel "Cek email" di 390 dan 1440 serta alert login.

- [ ] **Step 9: Commit**

```bash
git add packages/auth/src/config.ts apps/web/src/features/auth apps/web/locales/id-ID.po apps/server/src/http/auth.test.ts
git commit -m "feat(auth): wajibkan verifikasi email sebelum masuk"
```

---

### Task 3: Preview template berbahasa Indonesia

**Files:**

- Create: `packages/pdf/scripts/render-previews.ts`
- Modify: `packages/pdf/package.json` (script `previews`)
- Modify: `apps/web/src/routes/templates/$.tsx` (baris 4 dan 59)
- Modify: `apps/web/public/templates/jpg/*.jpg` (28 berkas)
- Modify: `apps/web/src/features/templates/gallery.tsx` (alt text)
- Test: `apps/web/src/dialogs/resume/template/data.test.ts` (tetap hijau)
- Test: `packages/pdf/src/preview-sample.test.ts` (baru)

**Interfaces:**

- Produces: `pnpm --filter @reactive-resume/pdf previews -- --out <dir>` menghasilkan 28 PDF.
- Consumes: `indonesianSampleResumeData`, `renderResume(forme, { data, template, resolveSectionTitle })`, `section-title-catalog.json` locale `id-ID`.

- [ ] **Step 1: Tulis tes yang gagal untuk sample preview**

```ts
// packages/pdf/src/preview-sample.test.ts
import { describe, expect, it } from "vitest";
import { indonesianSampleResumeData } from "@reactive-resume/schema/resume/sample-id";

describe("preview sample", () => {
  it("memakai locale Indonesia dan satu halaman", () => {
    expect(indonesianSampleResumeData.metadata.page.locale).toBe("id-ID");
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan lolos (sample sudah benar)**

Run: `pnpm --filter @reactive-resume/pdf exec vitest run src/preview-sample.test.ts`
Expected: PASS. Tes ini mengunci asumsi; bukan tes yang gagal.

- [ ] **Step 3: Buat skrip render 28 PDF**

Skrip membaca `templateSchema.options`, merender setiap template dengan `indonesianSampleResumeData` (foto disembunyikan), dan memakai resolver:

```ts
const idTitles = sectionTitleCatalog["id-ID"] ?? {};
const resolveSectionTitle = (input) =>
  idTitles[input.defaultEnglishTitle ?? ""] ?? input.defaultEnglishTitle ?? input.sectionId;
```

Tulis ke direktori `--out` (default `$TMPDIR/portofit-previews`). Jangan menulis ke repo pada langkah ini.

- [ ] **Step 4: Ukur 28 PDF sebelum menyentuh gambar**

Untuk setiap PDF, catat: jumlah halaman, isi halaman terakhir (persen), margin kiri/kanan, lebar teks. Kriteria lulus: satu halaman, isi > 50 persen, lebar teks > 50 persen lebar halaman. Empat template yang tampak cacat di contact sheet resolusi rendah harus diperiksa pada ukuran penuh sebelum dinyatakan cacat.

- [ ] **Step 4b: Perbaiki hanya cacat yang terukur**

Bila ada halaman di bawah 50 persen, teks terpotong, atau kolom sempit: perbaiki `metadata.layout.pages` atau template yang bersangkutan di task ini, lalu render ulang dan ukur lagi. Jangan mengganti gambar preview selama masih ada cacat. Bila tidak ada cacat, catat `0 cacat` di laporan task dan lanjut.

- [ ] **Step 5: Rasterisasi ke JPG**

Dengan `py -3.12` + PyMuPDF: render halaman 1 pada lebar 510 px (rasio A4 menghasilkan 510×721), simpan JPEG kualitas 82 ke `apps/web/public/templates/jpg/<id>.jpg`. Timpa 28 berkas lama. Jangan mengubah nama berkas.

- [ ] **Step 6: Ganti sample di rute preview**

Di `apps/web/src/routes/templates/$.tsx`, ganti impor `sampleResumeData` dari `@reactive-resume/schema/resume/sample` menjadi `indonesianSampleResumeData` dari `@reactive-resume/schema/resume/sample-id`, dan pakai di `createResumePdfBlob`.

- [ ] **Step 7: Perbaiki alt text galeri**

Di `gallery.tsx`, ganti `alt={`${template.name} resume template`}` menjadi `alt={`Contoh template CV ${template.name}`}`. Bungkus lewat `Trans` bila pola i18n memungkinkan; minimal gunakan string Indonesia karena halaman ini berbahasa Indonesia.

- [ ] **Step 8: Verifikasi visual**

Buka `/templates` di 1440 dan 390. Semua kartu harus menampilkan CV Indonesia (Rizky Pratama, Ringkasan, Pengalaman, Pendidikan). Buka `/templates/onyx`, `/templates/swiss`, `/templates/compact`, `/templates/azurill`, `/templates/timeline`; tidak ada teks terpotong.

- [ ] **Step 9: Commit**

```bash
git add packages/pdf/scripts packages/pdf/package.json packages/pdf/src/preview-sample.test.ts apps/web/src/routes/templates apps/web/src/features/templates apps/web/public/templates/jpg
git commit -m "feat(templates): preview bahasa Indonesia dari sample yang sama dengan dokumen baru"
```

---

### Task 4: Performa scroll beranda

**Files:**

- Modify: `apps/web/src/features/homepage/landing.css` (utility `header-taper` sekitar 309–318, `window-shadow` sekitar 321–333)
- Modify: `apps/web/src/features/homepage/scroll.ts`
- Create: `tooling/perf/scroll-probe.mjs`
- Modify: `tooling/package.json` (script `perf:scroll`)

**Interfaces:**

- Produces: `node tooling/perf/scroll-probe.mjs <url>` mencetak `p50`, `p95`, `max` frame dan jumlah long task.
- Consumes: tidak ada.

- [ ] **Step 1: Ukur baseline sebelum mengubah apa pun**

Jalankan Lighthouse mobile dan `scroll-probe` terhadap build lokal atau situs live. Catat: skor performa, TBT, Style & Layout, p50/p95/max frame, jumlah frame > 50 ms. Simpan angkanya di komentar PR/commit message.

- [ ] **Step 2: Matikan blur yang mahal di layar kecil**

Di `landing.css`, tambah:

```css
@media (max-width: 1023px) {
  .window-shadow {
    display: none;
  }
  .header-taper {
    backdrop-filter: none;
  }
}
```

Periksa juga `backdrop-filter: blur(8px)` pada bar bawah; di layar sentuh ganti dengan latar solid. Jangan menghapus efek di desktop.

- [ ] **Step 3: Rapikan engine scroll — baca dulu, tulis kemudian**

Di `scroll.ts`:

1. Buat `const sectionByIndex = new Map<number, HTMLElement>(sections.map((s) => [Number(s.dataset.scene), s]))`; ganti `sectionAt` agar memakai map, bukan `find` tiap panggilan.
2. Dalam `measure`, kumpulkan semua `getBoundingClientRect` dan nilai turunan (progress, scan, prepare, night, clock, lens, thread paths) **sebelum** menulis `style.setProperty`.
3. Pindahkan `drawThreads(tailorSection)` ke fase baca; panggil hanya bila `at(SCENE.tailor)` berubah lebih dari 0.005 sejak panggilan terakhir.
4. Tambah `if (document.hidden) return;` di awal `measure`.
5. Jangan mengubah ambang scene, durasi, atau urutan.

- [ ] **Step 4: Jalankan tes engine yang sudah ada**

Run: `pnpm --filter web exec vitest run src/features/homepage/scroll.test.ts`
Expected: PASS tanpa perubahan ekspektasi.

- [ ] **Step 5: Ukur sesudah perubahan**

Jalankan `scroll-probe` dengan CPU throttle 6× dan Lighthouse mobile. Target: p95 < 33 ms, tidak ada frame > 50 ms, TBT turun minimal 30 persen. Bila target tidak tercapai, jangan mengklaim selesai; catat sisa penyebab (JS boot, `content-visibility`, atau reactive hydration) dan ajukan langkah lanjutan.

- [ ] **Step 6: Verifikasi visual**

Tangkap 1440 dan 390 pada scene hero, write, design, check, tailor, share, prepare. Cerita dan posisi elemen harus sama; hanya blur di layar kecil yang hilang.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/features/homepage/landing.css apps/web/src/features/homepage/scroll.ts tooling/perf tooling/package.json
git commit -m "perf(home): buang blur layar kecil dan rapikan pembacaan layout saat scroll"
```

---

### Task 5: Deploy dan verifikasi

**Files:** tidak ada perubahan kode.

- [ ] **Step 1: Gerbang lokal**

Run: `pnpm lint && pnpm typecheck && pnpm test`
Expected: hijau. Bila ada tes yang sudah gagal sebelum perubahan, catat dan bandingkan dengan `git stash`.

- [ ] **Step 2: Build**

Run: `cd apps/web && npx tsc -p tsconfig.json --noEmit && npx vite build`, lalu `cd ../server && npx tsc -p tsconfig.json --noEmit && npx vitest run src/static/web.test.ts`.

- [ ] **Step 3: Commit dan push**

Push ke `fork` (`udin-petot/portofit`). Tunggu build image GHCR selesai; catat tag `sha-...`.

- [ ] **Step 4: Deploy**

Ikuti `references/deploy-dan-operasi.md`: stop `portofit-guard.timer`, `docker compose pull app`, `docker compose up -d --force-recreate app`, start guard. Jangan `docker compose down`.

- [ ] **Step 5: Verifikasi produksi**

- `/api/health` 200.
- Daftar dengan email sungguhan → terima link < 60 detik → verifikasi → masuk.
- Daftar dengan email yang sudah terdaftar → panel "Cek email" → jalur Masuk/Lupa password terlihat.
- Popup pembayaran di 390: tiga langkah + QR + tombol unggah terlihat.
- `/templates`: 28 preview Indonesia; buka lima template.
- Lighthouse mobile dan `scroll-probe` ulang; catat angka akhir.

- [ ] **Step 6: Catat hasil**

Tulis angka sebelum/sesudah dan tautan tangkapan layar di `docs/superpowers/plans/2026-11-29-keluhan-pengguna.md` bagian bawah, lalu commit.
