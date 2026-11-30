-- Midtrans QRIS: satu pesanan satu transaksi gateway, QR disimpan sendiri.
-- Jalur manual tetap default, jadi pesanan lama dan fallback tidak perlu diisi apa pun.

ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "provider" text NOT NULL DEFAULT 'manual';
ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "provider_order_id" text;
ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "provider_tx_id" text;
ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "qr_path" text;

-- Midtrans menolak order_id yang sudah dipakai transaksi lain, jadi nilainya harus unik di sisi kita.
CREATE UNIQUE INDEX IF NOT EXISTS "billing_order_provider_order_id_unique"
	ON "billing_order" ("provider_order_id");

CREATE INDEX IF NOT EXISTS "billing_order_provider_status_index"
	ON "billing_order" ("provider", "status");
