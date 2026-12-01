-- Paywuz: QR per pesanan dari aggregator QRIS.
-- QR dikirim sebagai string (bukan gambar), dan Paywuz mewajibkan data pembeli di setiap transaksi.

ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "qr_string" text;
ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "buyer_name" text;
ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "buyer_phone" text;
