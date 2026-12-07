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

	it("calls the career routes Persiapan, with Asisten AI, Career Profile and question bank", () => {
		const prepare = CAREER_PRODUCT_GUIDE.split("\n").find((line) => line.startsWith("- Persiapan (/dashboard/career)"));
		expect(prepare).toMatch(/Asisten AI/);
		expect(prepare).toMatch(/Profil Karier/);
		expect(prepare).toMatch(/Bank soal \(\/dashboard\/career\/bank\)/);
		// The overview's three shortcut cards were removed; it lists every upcoming interview instead.
		expect(prepare).not.toMatch(/tiga tempat persiapan/);
		expect(prepare).toMatch(/semua wawancara yang akan datang/);
		expect(CAREER_PRODUCT_GUIDE).not.toMatch(/^- Karier/m);
	});

	it("names the workspace tabs the way the interface labels them", () => {
		const detail = CAREER_PRODUCT_GUIDE.split("\n").find((line) => line.startsWith("- Detail lamaran"));
		expect(detail).toMatch(/Cek cocok/);
		expect(detail).toMatch(/Lamar untuk/);
		expect(detail).toMatch(/Persiapan untuk/);
		expect(detail).toMatch(/Latihan untuk/);
		expect(detail).toMatch(/Evaluasi untuk/);
		expect(detail).toMatch(/Pesan untuk/);
		expect(detail).toMatch(/Tersimpan untuk/);
		expect(detail).not.toMatch(/tab Fit\b/);
	});
});
