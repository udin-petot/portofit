import type { CareerNotice } from "@reactive-resume/schema/career";
import { describe, expect, it } from "vitest";
import { noticeEmailText, noticeText } from "./notices";

const every: CareerNotice[] = [
	{ type: "opportunities", count: 1, query: "staf administrasi" },
	{ type: "opportunities", count: 3, query: "staf administrasi" },
	{ type: "briefing", company: "Nusantara Digital", role: "Staf Admin" },
	{ type: "followup", company: "Nusantara Digital", role: "Staf Admin" },
	{ type: "schedule-failed", reason: "stopped" },
	{ type: "schedule-failed", reason: "failed" },
	{ type: "email-failed" },
	{ type: "briefing-paused" },
];

describe("career notice words", () => {
	it("speaks Indonesian to an Indonesian reader", () => {
		expect(noticeText({ type: "opportunities", count: 1, query: "staf administrasi" }, "id-ID")).toEqual({
			title: "1 lowongan baru untuk ditinjau",
			body: "Ditemukan oleh pencarian “staf administrasi”. Tinjau dulu sebelum melacaknya.",
		});
		expect(noticeText({ type: "opportunities", count: 3, query: "kasir" }, "id-ID").title).toBe(
			"3 lowongan baru untuk ditinjau",
		);
		expect(noticeText({ type: "briefing", company: "Nusantara Digital", role: "Staf Admin" }, "id-ID")).toEqual({
			title: "Briefing Nusantara Digital sudah siap",
			body: "Nusantara Digital · Staf Admin",
		});
		expect(noticeEmailText("id-ID")).toBe("Ada pembaruan karier di PortoFit.");
	});

	it("leaves no English sentence in any Indonesian notice", () => {
		for (const notice of every) {
			const { title, body } = noticeText(notice, "id-ID");
			expect(`${title} ${body}`, notice.type).not.toMatch(/\b(the|your|review|ready|needs|attention|with|check)\b/i);
		}
	});

	it("keeps English for English and for languages without these words yet", () => {
		const notice: CareerNotice = { type: "opportunities", count: 2, query: "data analyst" };
		expect(noticeText(notice, "en-US").title).toBe("2 new roles to review");
		expect(noticeText(notice, "de-DE").title).toBe("2 new roles to review");
		expect(noticeEmailText("en-US")).toBe("You have a career update in PortoFit.");
	});
});
