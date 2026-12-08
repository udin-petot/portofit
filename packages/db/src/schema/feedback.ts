import { sql } from "drizzle-orm";
import * as pg from "drizzle-orm/pg-core";
import { generateId } from "@reactive-resume/utils/string";
import { user } from "./auth";

/**
 * Masukan dari pengguna yang login. Dua sumber:
 * - "download": bintang 1–5 (wajib) dan komentar opsional, ditanya sekali setelah CV di-download;
 * - "bantuan": jenis (saran/masalah/lainnya) dan pesan (wajib), dikirim dari panel Bantuan.
 * `page` hanya pathname tempat masukan dikirim, tanpa query string dan tanpa isi dokumen.
 */
export const feedback = pg.pgTable(
	"feedback",
	{
		id: pg
			.text("id")
			.notNull()
			.primaryKey()
			.$defaultFn(() => generateId()),
		userId: pg
			.text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		source: pg.text("source").notNull(),
		category: pg.text("category"),
		rating: pg.integer("rating"),
		message: pg.text("message"),
		page: pg.text("page"),
		createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		readAt: pg.timestamp("read_at", { withTimezone: true }),
	},
	(t) => [
		pg.index().on(t.createdAt.desc()),
		pg.index().on(t.userId, t.source),
		pg.check("feedback_rating_range", sql`${t.rating} IS NULL OR ${t.rating} BETWEEN 1 AND 5`),
		pg.check(
			"feedback_source_shape",
			sql`(${t.source} = 'download' AND ${t.rating} IS NOT NULL AND ${t.category} IS NULL)
				OR (${t.source} = 'bantuan' AND ${t.rating} IS NULL AND ${t.category} IN ('saran', 'masalah', 'lainnya') AND ${t.message} IS NOT NULL)`,
		),
	],
);
