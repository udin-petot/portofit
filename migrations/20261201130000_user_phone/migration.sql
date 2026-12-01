-- Nomor HP disimpan di profil supaya QRIS gateway tidak menanyakan data pembeli berulang kali.

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "phone" text;
