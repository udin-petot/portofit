-- Discovery schedules search one country (Indonesia by default, NULL for anywhere) and optionally one region in it.
-- Existing schedules take the defaults: Indonesia, whole country.

ALTER TABLE "career_schedule" ADD COLUMN IF NOT EXISTS "country" text DEFAULT 'ID';
ALTER TABLE "career_schedule" ADD COLUMN IF NOT EXISTS "region" text DEFAULT '' NOT NULL;
