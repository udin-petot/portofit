-- Ladder harga konsisten: satuan lamaran/wawancara Rp10.000, paket 3 jadi Rp9.000 per kredit.
-- Harga pembanding disamakan dengan nilai satuan supaya badge "Hemat" mencerminkan diskon sebenarnya.

UPDATE "billing_plan" SET "price_idr" = 27000, "compare_at_idr" = 30000 WHERE "code" = 'lamaran-3';
UPDATE "billing_plan" SET "price_idr" = 27000, "compare_at_idr" = 30000 WHERE "code" = 'wawancara-3';
UPDATE "billing_plan" SET "compare_at_idr" = 26000 WHERE "code" = 'mulai-cepat';
UPDATE "billing_plan" SET "compare_at_idr" = 68000 WHERE "code" = 'karier-lengkap';
UPDATE "billing_plan" SET "compare_at_idr" = 110000 WHERE "code" = 'karier-pro';
