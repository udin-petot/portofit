import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/pg-core";
import { feedback } from "./feedback";

describe("feedback table", () => {
	const config = getTableConfig(feedback);
	const column = (name: string) => config.columns.find((item) => item.name === name);

	it("belongs to a user and goes with the account", () => {
		expect(column("user_id")?.notNull).toBe(true);
		const foreignKey = config.foreignKeys[0]?.reference();
		expect(foreignKey?.foreignTable && getTableConfig(foreignKey.foreignTable).name).toBe("user");
		expect(config.foreignKeys[0]?.onDelete).toBe("cascade");
	});

	it("keeps rating, category and message optional, and stays unread until an admin reads it", () => {
		expect(column("source")?.notNull).toBe(true);
		expect(column("rating")?.notNull).toBe(false);
		expect(column("category")?.notNull).toBe(false);
		expect(column("message")?.notNull).toBe(false);
		expect(column("read_at")?.notNull).toBe(false);
	});

	it("checks the rating range and the shape of each source in the database too", () => {
		const names = config.checks.map((check) => check.name).sort();
		expect(names).toEqual(["feedback_rating_range", "feedback_source_shape"]);
	});
});
