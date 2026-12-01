-- Denyut job terjadwal: admin perlu tahu penyapu pesanan dan rekonsiliasi gateway benar-benar jalan.

CREATE TABLE IF NOT EXISTS "billing_job_run" (
	"job" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"detail" jsonb,
	"last_run_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "billing_job_run_last_run_at_index" ON "billing_job_run" ("last_run_at");
