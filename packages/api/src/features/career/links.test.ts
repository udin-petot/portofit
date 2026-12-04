import { describe, expect, it } from "vitest";
import { CAREER_PRODUCT_GUIDE } from "./guide";
import { APPLICATIONS_URL, OPENINGS_URL, scheduleUrl } from "./links";

describe("career notification links", () => {
	it("point at Applications, where needs action, openings and saved searches live", () => {
		expect(APPLICATIONS_URL).toBe("/dashboard/applications");
		expect(OPENINGS_URL).toBe("/dashboard/applications?view=roles");
		expect(scheduleUrl("schedule 1")).toBe("/dashboard/applications?view=roles&schedule=schedule%201");
	});

	it("never send new notifications to the old career overview", () => {
		for (const url of [APPLICATIONS_URL, OPENINGS_URL, scheduleUrl("x")])
			expect(url).not.toContain("/dashboard/career");
	});
});

describe("coach product guide", () => {
	it("tells the coach that openings and saved searches moved to Applications", () => {
		const applications = CAREER_PRODUCT_GUIDE.split("\n").find((line) =>
			line.startsWith("- Lamaran (/dashboard/applications)"),
		);
		expect(applications).toMatch(/Perlu tindakan/);
		expect(applications).toMatch(/Lowongan/);
		expect(applications).toMatch(/pencarian otomatis/);
		expect(applications).toMatch(/Penawaran.*\/dashboard\/applications\/offers/);
		expect(CAREER_PRODUCT_GUIDE).not.toMatch(/Today berisi/);
	});

	it("calls the career routes Persiapan, with the coach, Career Profile and question bank", () => {
		const prepare = CAREER_PRODUCT_GUIDE.split("\n").find((line) => line.startsWith("- Persiapan (/dashboard/career)"));
		expect(prepare).toMatch(/Coach/);
		expect(prepare).toMatch(/Profil Karier/);
		expect(prepare).toMatch(/Bank soal \(\/dashboard\/career\/bank\)/);
		expect(CAREER_PRODUCT_GUIDE).not.toMatch(/^- Karier/m);
	});
});
