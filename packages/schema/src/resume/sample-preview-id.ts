import type { Template } from "../templates";
import type { ResumeData } from "./data";
import { templateLayouts, withTemplate } from "../templates";
import { indonesianSampleResumeData } from "./sample-id";

const noWebsite = { url: "", label: "", inlineLink: false };

const list = (...items: string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;

/**
 * The CV the template gallery shows: the same invented persona as the starting example, filled out to a full page the
 * way Indonesian job seekers write theirs (three jobs with results, skills by category, a BNSP certificate), so every
 * thumbnail looks like a finished CV. New users still start from the shorter `indonesianSampleResumeData`.
 */
export const indonesianPreviewResumeData: ResumeData = (() => {
	const data = structuredClone(indonesianSampleResumeData);

	data.basics.headline = "Staf Administrasi & Operasional";
	data.summary.content =
		"<p>Staf administrasi dengan 4 tahun pengalaman mengelola arsip, jadwal, dan anggaran operasional kantor. Terbiasa dengan Excel dan Google Workspace, rapi dalam dokumentasi, dan nyaman berkoordinasi lintas tim. Bersertifikat BNSP bidang administrasi perkantoran.</p>";

	data.sections.experience.items = [
		{
			id: "a7c1f6d2-3b4e-4f5a-9c6d-7e8f9a0b1c2d",
			hidden: false,
			company: "Nusantara Digital",
			position: "Staf Administrasi",
			location: "Yogyakarta",
			period: "Januari 2024 – Sekarang",
			dates: { start: "2024-01", end: null, present: true },
			website: noWebsite,
			description: list(
				"Mengelola arsip digital 1.200 dokumen dan menyusun prosedur penamaan yang dipakai seluruh tim.",
				"Menyiapkan jadwal rapat direksi, korespondensi vendor, dan rekap belanja kantor bulanan.",
				"Memangkas waktu pengajuan reimburse dari 5 hari menjadi 2 hari dengan formulir Google Forms.",
				"Mendampingi 6 karyawan baru dalam proses administrasi dan inventaris perangkat.",
			),
			roles: [],
		},
		{
			id: "b8d2a7e3-4c5f-4a6b-8d7e-8f9a0b1c2d3e",
			hidden: false,
			company: "Loket Kreatif",
			position: "Admin Operasional",
			location: "Yogyakarta",
			period: "Juli 2022 – Desember 2023",
			dates: { start: "2022-07", end: "2023-12", present: false },
			website: noWebsite,
			description: list(
				"Mendata 1.200 pendaftar acara, mencocokkan pembayaran, dan mengirim konfirmasi ke peserta.",
				"Merapikan surat masuk dan keluar ke dalam arsip digital departemen.",
				"Menyusun laporan kas kecil mingguan tanpa selisih selama 18 bulan.",
			),
			roles: [],
		},
		{
			id: "c9e3b8f4-5d6a-4b7c-9e8f-9a0b1c2d3e4f",
			hidden: false,
			company: "Kantor Kecamatan Depok",
			position: "Magang Administrasi",
			location: "Sleman",
			period: "Januari 2021 – Maret 2021",
			dates: { start: "2021-01", end: "2021-03", present: false },
			website: noWebsite,
			description: list(
				"Melayani permohonan surat keterangan warga dan mencatatnya di buku register.",
				"Membantu digitalisasi 800 berkas kependudukan ke spreadsheet.",
			),
			roles: [],
		},
	];

	data.sections.skills.items = [
		{
			id: "d0f4c9a5-6e7b-4c8d-8f9a-0b1c2d3e4f5a",
			hidden: false,
			icon: "clipboard-text",
			iconColor: "",
			name: "Administrasi",
			proficiency: "Mahir",
			level: 4,
			keywords: ["Kearsipan", "Penjadwalan", "Korespondensi", "Notulen rapat"],
		},
		{
			id: "e1a5d0b6-7f8c-4d9e-9a0b-1c2d3e4f5a6b",
			hidden: false,
			icon: "table",
			iconColor: "",
			name: "Perkantoran",
			proficiency: "Mahir",
			level: 4,
			keywords: ["Microsoft Excel", "Google Workspace", "Data entry", "Pivot table"],
		},
		{
			id: "f2b6e1c7-8a9d-4e0f-8b1c-2d3e4f5a6b7c",
			hidden: false,
			icon: "coins",
			iconColor: "",
			name: "Keuangan",
			proficiency: "Menengah",
			level: 3,
			keywords: ["Kas kecil", "Rekap anggaran", "Reimburse"],
		},
		{
			id: "a3c7f2d8-9b0e-4f1a-9c2d-3e4f5a6b7c8d",
			hidden: false,
			icon: "chat-text",
			iconColor: "",
			name: "Komunikasi",
			proficiency: "Menengah",
			level: 3,
			keywords: ["Koordinasi lintas tim", "Layanan vendor", "Pelayanan publik"],
		},
	];

	data.sections.languages.items = [
		{
			id: "b4d8a3e9-0c1f-4a2b-8d3e-4f5a6b7c8d9e",
			hidden: false,
			language: "Indonesia",
			fluency: "Bahasa ibu",
			level: 5,
		},
		{ id: "c5e9b4f0-1d2a-4b3c-9e4f-5a6b7c8d9e0f", hidden: false, language: "Inggris", fluency: "Menengah", level: 3 },
	];

	data.sections.certifications.items = [
		{
			id: "d6f0c5a1-2e3b-4c4d-8f5a-6b7c8d9e0f1a",
			hidden: false,
			title: "Sertifikasi Kompetensi Administrasi Perkantoran",
			issuer: "BNSP",
			date: "Mei 2025",
			website: noWebsite,
			description: "",
		},
		{
			id: "e7a1d6b2-3f4c-4d5e-9a6b-7c8d9e0f1a2b",
			hidden: false,
			title: "Microsoft Office Specialist: Excel Associate",
			issuer: "Microsoft",
			date: "Oktober 2024",
			website: noWebsite,
			description: "",
		},
	];

	data.metadata.layout.pages = [
		{
			fullWidth: false,
			main: ["summary", "experience", "education", "projects"],
			sidebar: ["skills", "certifications", "languages"],
		},
	];

	return data;
})();

/** One-column templates drawn around a photo; every two-column template shows it too. */
const photoTemplates: ReadonlySet<Template> = new Set(["onyx", "persian", "humanist", "potret"]);
/** Templates whose reference layout lists skills as bullets in two columns. */
const twoColumnSkillTemplates: ReadonlySet<Template> = new Set(["tegas", "potret"]);

/**
 * The preview CV as one template shows it: the template's own fonts and accent, a photo where the layout is built
 * around one, and skills in two columns where its reference lists them that way. The gallery thumbnails and the
 * public preview page both use it, so they show the same CV. `pictureUrl` replaces the site path for renderers that
 * cannot fetch one (the thumbnail script passes a data URL).
 */
export function templatePreviewResumeData(
	template: Template,
	pictureUrl: string = indonesianPreviewResumeData.picture.url,
): ResumeData {
	const data = withTemplate(structuredClone(indonesianPreviewResumeData), template);
	const showPhoto = templateLayouts[template].columns === 2 || photoTemplates.has(template);
	data.picture = { ...data.picture, hidden: !showPhoto, url: pictureUrl };

	if (twoColumnSkillTemplates.has(template)) {
		data.sections.skills.columns = 2;
		data.sections.skills.keywordLayout = "list";
	}

	return data;
}
