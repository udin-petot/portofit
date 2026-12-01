-- Minimum QRIS Paywuz adalah Rp10.000, jadi dua paket termurah dinaikkan melewati batas itu.
-- Harga satuan lamaran tetap Rp10.000; paket 3 lamaran tidak diubah agar diskonnya tetap terlihat.

UPDATE "billing_plan" SET "price_idr" = 10000, "compare_at_idr" = NULL WHERE "code" = 'lamaran';
UPDATE "billing_plan" SET "price_idr" = 12000, "compare_at_idr" = 15000 WHERE "code" = 'coach-20';
