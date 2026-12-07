import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/pg-core";
import { user } from "./auth";

describe("user table", () => {
	it("defaults the timezone to Asia/Jakarta for rows written without one", () => {
		const timezone = getTableConfig(user).columns.find((column) => column.name === "timezone");
		expect(timezone?.default).toBe("Asia/Jakarta");
	});
});
