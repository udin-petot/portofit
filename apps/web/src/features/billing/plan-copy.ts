import { t } from "@lingui/core/macro";

type PlanCopy = { name: string; description: string; unit: string; tagline?: string };

/** The two plans seeded in the database. Keeping the copy here means the English default never shows Indonesian plan text. */
const PLAN_COPY: Record<"en" | "id", Record<string, PlanCopy>> = {
	en: {
		lamaran: {
			name: "Resume + Cover Letter per Application",
			description:
				"A tailored resume, a cover letter, and a match score for one job. Start it from the application itself, with Prepare this application.",
			unit: "application credit",
		},
		"lamaran-3": {
			name: "Three Applications",
			description: "Three application credits: a tailored resume, a cover letter, and a match score for each job.",
			unit: "application credits",
		},
		wawancara: {
			name: "Interview Practice Session",
			description:
				"One practice session with questions for your field and feedback. Start it from Practise in the application workspace.",
			unit: "interview session credit",
		},
		"wawancara-3": {
			name: "Three Interview Sessions",
			description: "Three practice sessions with questions for your field and AI feedback.",
			unit: "interview session credits",
		},
		"coach-20": {
			name: "AI Assistant 20 Messages",
			description: "Twenty AI Assistant messages for strategy, job search, and interview answer reviews.",
			unit: "AI Assistant messages",
		},
		"mulai-cepat": {
			name: "Quick Start",
			description: "One application, one interview session, and ten AI Assistant messages to try the whole flow.",
			unit: "mixed credits",
			tagline: "Try the whole flow once.",
		},
		"karier-lengkap": {
			name: "Complete Career Bundle",
			description:
				"Three applications, two interview sessions, and thirty AI Assistant messages for one full job hunt.",
			unit: "mixed credits",
			tagline: "For one full job hunt.",
		},
		"karier-pro": {
			name: "Career Pro Bundle",
			description: "Five applications, three interview sessions, and fifty AI Assistant messages for a serious search.",
			unit: "mixed credits",
			tagline: "For a longer, serious search.",
		},
	},
	id: {
		lamaran: {
			name: "Resume + Surat Lamaran per Lamaran",
			description:
				"Resume disesuaikan, surat lamaran, dan skor kecocokan untuk satu lowongan. Dimulai dari halaman lamaran, lewat tombol Siapkan berkas lamaran.",
			unit: "kredit lamaran",
		},
		"lamaran-3": {
			name: "Paket Lamar 3",
			description: "Tiga kredit lamaran: resume disesuaikan, surat lamaran, dan skor kecocokan untuk tiap lowongan.",
			unit: "kredit lamaran",
		},
		wawancara: {
			name: "Sesi Latihan Wawancara",
			description:
				"Satu sesi latihan dengan pertanyaan sesuai bidang dan umpan balik. Dimulai dari tab Latihan di halaman lamaran.",
			unit: "kredit sesi wawancara",
		},
		"wawancara-3": {
			name: "Paket Wawancara 3",
			description: "Tiga sesi latihan dengan pertanyaan sesuai bidang dan umpan balik AI.",
			unit: "kredit sesi wawancara",
		},
		"coach-20": {
			name: "Paket Asisten AI 20",
			description: "Dua puluh pesan Asisten AI untuk strategi, cari lowongan, dan bedah jawaban wawancara.",
			unit: "pesan Asisten AI",
		},
		"mulai-cepat": {
			name: "Mulai Cepat",
			description: "Satu lamaran, satu sesi wawancara, dan sepuluh pesan Asisten AI untuk mencoba seluruh alur.",
			unit: "kredit campuran",
			tagline: "Coba seluruh alur sekali.",
		},
		"karier-lengkap": {
			name: "Karier Lengkap",
			description:
				"Tiga lamaran, dua sesi wawancara, dan tiga puluh pesan Asisten AI untuk satu siklus pencarian kerja.",
			unit: "kredit campuran",
			tagline: "Untuk satu siklus pencarian kerja.",
		},
		"karier-pro": {
			name: "Karier Pro",
			description: "Lima lamaran, tiga sesi wawancara, dan lima puluh pesan Asisten AI untuk pencarian yang serius.",
			unit: "kredit campuran",
			tagline: "Untuk pencarian kerja yang lebih panjang.",
		},
	},
};

export type PlanLike = { code: string; name: string; description: string | null; kind: string };

/** A plan's reader-facing text, shared by the pricing cards, the credit ledger and the order list so all three agree. */
export function getPlanCopy(plan: PlanLike, english: boolean): PlanCopy {
	const localized = PLAN_COPY[english ? "en" : "id"][plan.code];
	if (localized) return localized;
	return {
		name: plan.name,
		description: plan.description ?? "",
		unit:
			plan.kind === "interview"
				? t`interview session credit`
				: plan.kind === "coach"
					? t`AI Assistant messages`
					: plan.kind === "bundle"
						? t`mixed credits`
						: t`application credit`,
	};
}
