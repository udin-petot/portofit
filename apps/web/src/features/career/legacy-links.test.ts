import { expect, it } from "vitest";
import { scheduleRedirect } from "./legacy-links";

it("sends an old schedule link to the same saved search under Applications", () => {
	expect(scheduleRedirect("schedule-1")).toEqual({
		to: "/dashboard/applications",
		search: { view: "roles", schedule: "schedule-1" },
	});
	expect(scheduleRedirect("new").search.schedule).toBe("new");
});
