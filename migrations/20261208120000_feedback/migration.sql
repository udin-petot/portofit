-- Masukan pengguna: rating setelah download CV dan pesan dari panel Bantuan. Dibaca admin di konsol.

CREATE TABLE IF NOT EXISTS "feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"source" text NOT NULL,
	"category" text,
	"rating" integer,
	"message" text,
	"page" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "feedback_rating_range" CHECK ("rating" IS NULL OR "rating" BETWEEN 1 AND 5),
	CONSTRAINT "feedback_source_shape" CHECK (
		("source" = 'download' AND "rating" IS NOT NULL AND "category" IS NULL)
		OR ("source" = 'bantuan' AND "rating" IS NULL AND "category" IN ('saran', 'masalah', 'lainnya') AND "message" IS NOT NULL)
	)
);

DO $$ BEGIN
	ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "feedback_created_at_index" ON "feedback" ("created_at" DESC);
CREATE INDEX IF NOT EXISTS "feedback_user_id_source_index" ON "feedback" ("user_id", "source");
