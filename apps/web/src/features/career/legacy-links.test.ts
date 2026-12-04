import { expect, it } from "vitest";
import { offersRedirect, scheduleRedirect } from "./legacy-links";

it("sends an old schedule link to the same saved search under Applications", () => {
	expect(scheduleRedirect("schedule-1")).toEqual({
		to: "/dashboard/applications",
		search: { view: "roles", schedule: "schedule-1" },
	});
	expect(scheduleRedirect("new").search.schedule).toBe("new");
});

it("keeps the compared pair when an old offers link opens", () => {
	expect(offersRedirect({ a: "offer-a", b: "offer-b" })).toEqual({
		to: "/dashboard/applications/offers",
		search: { a: "offer-a", b: "offer-b" },
	});
	expect(offersRedirect({})).toEqual({ to: "/dashboard/applications/offers", search: { a: undefined, b: undefined } });
});
