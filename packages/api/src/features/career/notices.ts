import type { CareerNotice } from "@reactive-resume/schema/career";

type NoticeWords = { title: string; body: string };

/** Indonesian when the reader reads Indonesian; English for every other language until it has its own words. */
const speaksIndonesian = (locale: string) => locale.toLowerCase().startsWith("id");

function indonesian(notice: CareerNotice): NoticeWords {
	switch (notice.type) {
		case "opportunities":
			return {
				title: `${notice.count} lowongan baru untuk ditinjau`,
				body: `Ditemukan oleh pencarian “${notice.query}”. Tinjau dulu sebelum melacaknya.`,
			};
		case "briefing":
			return { title: `Briefing ${notice.company} sudah siap`, body: `${notice.company} · ${notice.role}` };
		case "followup":
			return { title: `Saatnya follow-up ke ${notice.company}`, body: `${notice.company} · ${notice.role}` };
		case "schedule-failed":
			return {
				title: "Jadwal karier perlu dicek",
				body:
					notice.reason === "stopped"
						? "Proses berhenti berulang kali. Periksa jadwal ini."
						: "Pekerjaan karier gagal. Periksa layanan AI dan lamaran yang dipilih, lalu periksa jadwal ini.",
			};
		case "email-failed":
			return {
				title: "Email karier belum terkirim",
				body: "Pembaruanmu tetap ada di sini, tetapi emailnya belum bisa dipastikan terkirim.",
			};
		case "briefing-paused":
			return {
				title: "Briefing wawancara dijeda",
				body: "Wawancara yang disiapkan sudah dihapus. Pilih wawancara lain atau hapus jadwalnya.",
			};
	}
}

function english(notice: CareerNotice): NoticeWords {
	switch (notice.type) {
		case "opportunities":
			return {
				title: notice.count === 1 ? "1 new role to review" : `${notice.count} new roles to review`,
				body: `Found by your search for “${notice.query}”. Review them before tracking any.`,
			};
		case "briefing":
			return { title: `Your ${notice.company} briefing is ready`, body: `${notice.company} · ${notice.role}` };
		case "followup":
			return { title: `Follow up with ${notice.company}`, body: `${notice.company} · ${notice.role}` };
		case "schedule-failed":
			return {
				title: "Career schedule needs attention",
				body:
					notice.reason === "stopped"
						? "The worker stopped repeatedly. Review this schedule."
						: "Career work failed. Check the selected provider and application, then review this schedule.",
			};
		case "email-failed":
			return {
				title: "Career email needs attention",
				body: "Your update is available here. Email delivery could not be confirmed; check SMTP configuration.",
			};
		case "briefing-paused":
			return {
				title: "Interview briefing paused",
				body: "The interview it prepared for was removed. Choose another interview or delete the schedule.",
			};
	}
}

/**
 * The words for a career notice in the reader's language. Rows keep the notice itself, so the same row reads in
 * Indonesian on an Indonesian screen and in English elsewhere.
 */
export function noticeText(notice: CareerNotice, locale: string): NoticeWords {
	return speaksIndonesian(locale) ? indonesian(notice) : english(notice);
}

/** The line under a notice in its email. */
export function noticeEmailText(locale: string): string {
	return speaksIndonesian(locale) ? "Ada pembaruan karier di PortoFit." : "You have a career update in PortoFit.";
}
