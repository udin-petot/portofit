import type { PublicResumePdfOptions } from "@/features/resume/public/public-pdf";
import type { ResumeExportTarget } from "@reactive-resume/resume/export-sections";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { t } from "@lingui/core/macro";
import { useCallback, useState } from "react";
import { getResumeExportData } from "@reactive-resume/resume/export-sections";
import { toast } from "@reactive-resume/ui/components/toast";
import { downloadWithAnchor } from "@reactive-resume/utils/file";
import { notifyResumeDownloaded } from "@/features/feedback/download-prompt";
import { getLostCharactersMessage, getReadableErrorMessage } from "@/libs/error-message";
import { client } from "@/libs/orpc/client";
import { trackUsage } from "@/libs/usage";

/**
 * Section titles are stored empty by default and resolved (locale-aware) at render time. PDF does
 * this via an injected resolver; DOCX, ODT and Markdown reuse the same resolution here so their
 * section headings aren't blank. Returns a `(sectionId) => title` function.
 *
 * The PDF renderer, the DOCX/ODT builders and the Markdown serializer are 500 kB+ together and only
 * ever run from a click, so they are imported on demand instead of riding along in the editor's
 * first load.
 */
const createSectionTitleResolver = async (data: ResumeData) => {
	const [{ getResumeSectionTitle }, { createSectionTitleResolverForLocale }] = await Promise.all([
		import("@reactive-resume/pdf/section-title"),
		import("@/libs/resume/section-title-locale"),
	]);
	const resolveSectionTitle = await createSectionTitleResolverForLocale(data.metadata.page.locale);
	const dataWithResolver = { ...data, resolveSectionTitle };
	return (sectionId: string) => getResumeSectionTitle(dataWithResolver, sectionId);
};

// ponytail: loosened from Resume to Pick so public-resume (where name may be "" for non-owners) can reuse
type ExportableResume = {
	id?: string;
	name: string;
	slug: string;
	data: ResumeData;
};

type UseResumeExportOptions = {
	publicResumePdf?: PublicResumePdfOptions;
};

type DownloadPdfOptions = {
	includeCoverLetterHeader?: boolean;
};

export type ExportFormat = "pdf" | "docx" | "odt" | "md" | "json";

// Characters Windows and macOS won't take in a file name.
const UNSAFE_FILE_NAME_CHARACTERS = /[\\/:*?"<>|]/g;

/** A file name as the user typed it, minus the characters file systems reject. */
export const sanitizeFileName = (value: string) => value.replace(UNSAFE_FILE_NAME_CHARACTERS, "").trim();

/**
 * "First-Last-Resume" (or "First-Last-Cover-Letter"): recruiters see this name. Without a name on the
 * resume it falls back to the document's name.
 */
export function getDefaultFileName(resume: ExportableResume, target: ResumeExportTarget = "resume") {
	const words = (text: string) => sanitizeFileName(text).split(/\s+/).filter(Boolean);
	const person = words(resume.data.basics.name);
	const suffix = target === "cover-letter" ? ["Cover", "Letter"] : ["Resume"];
	if (person.length > 0) return [...person, ...suffix].join("-");
	return [...words(resume.name || resume.slug), ...(target === "cover-letter" ? suffix : [])].join("-") || "Resume";
}

/** Whether any text would land on the page: name, headline, summary, or an entry in any section. */
const hasPrintableText = (data: ResumeData) => {
	const text = (html: string) =>
		html
			.replace(/<[^>]*>/g, "")
			.replace(/&nbsp;/g, " ")
			.trim();
	const sections = Object.values(data.sections) as { items: readonly unknown[] }[];
	return Boolean(
		data.basics.name.trim() ||
		data.basics.headline.trim() ||
		text(data.summary.content) ||
		data.customSections.some((section) => section.items.length > 0) ||
		sections.some((section) => section.items.length > 0),
	);
};

// The file still downloads, with "?" for each character no font can draw.
const warnLostCharacters = (characters: string[]) =>
	toast.add({ type: "warning", id: "pdf-lost-characters", description: getLostCharactersMessage(characters) });

/** Builds one export file. It throws when the file can't be made, so each caller decides how to say so. */
export async function createExportFile(
	resume: ExportableResume,
	format: ExportFormat,
	target: ResumeExportTarget = "resume",
	options?: DownloadPdfOptions,
): Promise<Blob> {
	if (format === "json") {
		return new Blob([JSON.stringify(resume.data, null, 2)], { type: "application/json" });
	}

	const data = getResumeExportData(resume.data, target);
	if (format === "pdf") {
		// A PDF of an untouched document is blank paper with the template's rules and icons: it reads as a broken
		// download, and the person goes looking for a bug that isn't there.
		if (!hasPrintableText(data)) throw new Error("This document is still empty.", { cause: "empty-document" });
		const { createResumePdfBlob } = await import("./pdf-document");
		return createResumePdfBlob(data, undefined, target === "cover-letter" ? options : undefined, {
			onLostCharacters: warnLostCharacters,
		});
	}

	if (format === "md") {
		const [{ buildMarkdown }, resolveTitle] = await Promise.all([
			import("@reactive-resume/resume/markdown"),
			createSectionTitleResolver(data),
		]);
		return new Blob([buildMarkdown(data, resolveTitle)], { type: "text/markdown" });
	}

	const resolveTitle = await createSectionTitleResolver(data);
	if (format === "odt") {
		const { buildOdt } = await import("@reactive-resume/odt");
		return buildOdt(data, resolveTitle);
	}
	const { buildDocx } = await import("@reactive-resume/docx");
	return buildDocx(data, resolveTitle);
}

/** Prints a PDF blob through a hidden iframe; if the browser blocks that, opens it in a new tab instead. */
function printPdf(blob: Blob) {
	const url = URL.createObjectURL(blob);
	// ponytail: print the generated PDF via a hidden iframe (reliable in Chromium). If the browser
	// blocks iframe printing, fall back to opening the PDF in a new tab so the user can print manually.
	const iframe = document.createElement("iframe");
	iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
	iframe.src = url;
	iframe.onload = () => {
		try {
			iframe.contentWindow?.focus();
			iframe.contentWindow?.print();
		} catch {
			window.open(url, "_blank", "noopener");
		}
		setTimeout(() => {
			iframe.remove();
			URL.revokeObjectURL(url);
		}, 60_000);
	};
	document.body.appendChild(iframe);
}

/** One-click exports that report their own progress and failures in toasts (the bar, ⌘P, public pages). */
export function useResumeExport(resume: ExportableResume | undefined, exportOptions: UseResumeExportOptions = {}) {
	const [isExporting, setIsExporting] = useState(false);

	const onDownloadJSON = useCallback(async () => {
		if (!resume) return;
		try {
			downloadWithAnchor(await createExportFile(resume, "json"), `${getDefaultFileName(resume)}.json`);
			trackUsage("resume_export_json");
		} catch {
			toast.add({ type: "error", description: t`Could not generate the JSON. Please try again.` });
		}
	}, [resume]);

	const onDownloadMarkdown = useCallback(async () => {
		if (!resume) return;
		try {
			const blob = await createExportFile(resume, "md");
			downloadWithAnchor(blob, `${getDefaultFileName(resume)}.md`);
			trackUsage("resume_export_markdown");
		} catch {
			toast.add({ type: "error", description: t`Could not generate the Markdown. Please try again.` });
		}
	}, [resume]);

	const onDownloadDOCX = useCallback(async () => {
		if (!resume) return;
		try {
			const blob = await createExportFile(resume, "docx");
			downloadWithAnchor(blob, `${getDefaultFileName(resume)}.docx`);
			trackUsage("resume_export_docx");
			notifyResumeDownloaded();
		} catch {
			toast.add({ type: "error", description: t`Could not generate the DOCX. Please try again.` });
		}
	}, [resume]);

	const onDownloadPDF = useCallback(async () => {
		if (!resume) return;
		const toastId = toast.add({
			type: "loading",
			description: t`Generating your PDF...`,
		});
		setIsExporting(true);
		const makeBlob = async () => {
			if (!exportOptions.publicResumePdf) return createExportFile(resume, "pdf");
			const { resolvePublicResumePdfBlob } = await import("@/features/resume/public/public-pdf");
			return resolvePublicResumePdfBlob({ data: resume.data, ...exportOptions.publicResumePdf });
		};
		try {
			const blob = await makeBlob();
			downloadWithAnchor(blob, `${getDefaultFileName(resume)}.pdf`);
			trackUsage("resume_export_pdf");
			if (exportOptions.publicResumePdf) {
				// Statistics are best effort and must not delay or fail a completed browser download.
				void client.resume.statistics.recordDownload(exportOptions.publicResumePdf.publicResume).catch(() => undefined);
			} else {
				// Only the author is asked how PortoFit helped; a public page's visitor didn't build this resume.
				notifyResumeDownloaded();
			}
		} catch (error) {
			toast.add({
				type: "error",
				description: getReadableErrorMessage(error, t`Could not generate the PDF. Please try again.`),
			});
		}
		setIsExporting(false);
		toast.close(toastId);
	}, [exportOptions.publicResumePdf, resume]);

	const onPrint = useCallback(async () => {
		if (!resume) return;
		const toastId = toast.add({ type: "loading", description: t`Preparing your resume for printing...` });
		setIsExporting(true);
		const makeBlob = async () => {
			if (exportOptions.publicResumePdf) {
				const { resolvePublicResumePdfBlob } = await import("@/features/resume/public/public-pdf");
				return resolvePublicResumePdfBlob({ data: resume.data, ...exportOptions.publicResumePdf });
			}
			const { createResumePdfBlob } = await import("./pdf-document");
			return createResumePdfBlob(resume.data, undefined, undefined, { onLostCharacters: warnLostCharacters });
		};
		try {
			printPdf(await makeBlob());
		} catch (error) {
			toast.add({
				type: "error",
				description: getReadableErrorMessage(error, t`Could not prepare your resume for printing. Please try again.`),
			});
		}
		setIsExporting(false);
		toast.close(toastId);
	}, [exportOptions.publicResumePdf, resume]);

	return { onDownloadJSON, onDownloadMarkdown, onDownloadDOCX, onDownloadPDF, onPrint, isExporting };
}
