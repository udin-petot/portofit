import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/pg-core";
import { careerSchedule } from "./career";

describe("career_schedule table", () => {
	it("searches Indonesia across every region unless a schedule says otherwise", () => {
		const columns = getTableConfig(careerSchedule).columns;
		const country = columns.find((column) => column.name === "country");
		const region = columns.find((column) => column.name === "region");
		expect(country?.default).toBe("ID");
		expect(country?.notNull).toBe(false);
		expect(region?.default).toBe("");
		expect(region?.notNull).toBe(true);
	});
});
