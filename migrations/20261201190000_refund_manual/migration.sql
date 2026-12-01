-- Refund manual: pesanan lunas bisa dikembalikan dananya, kredit ditarik lagi, dan alasan tersimpan.

ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "refund_reason" text;
ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "refunded_by" text REFERENCES "user"("id") ON DELETE SET NULL;
ALTER TABLE "billing_order" ADD COLUMN IF NOT EXISTS "refunded_at" timestamp with time zone;
