// @vitest-environment happy-dom
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { act, renderHook } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";
import { useResumeExport } from "./use-resume-export";

const mocks = vi.hoisted(() => ({ notify: vi.fn(), download: vi.fn() }));
vi.mock("@/features/feedback/download-prompt", () => ({ notifyResumeDownloaded: mocks.notify }));
vi.mock("@reactive-resume/utils/file", () => ({ downloadWithAnchor: mocks.download }));
vi.mock("@/libs/usage", () => ({ trackUsage: vi.fn() }));
vi.mock("@/libs/orpc/client", () => ({
	client: { resume: { statistics: { recordDownload: vi.fn().mockResolvedValue(undefined) } } },
}));
vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: vi.fn(), close: vi.fn() } }));
vi.mock("./pdf-document", () => ({ createResumePdfBlob: vi.fn().mockResolvedValue(new Blob(["%PDF"])) }));
vi.mock("@/features/resume/public/public-pdf", () => ({
	resolvePublicResumePdfBlob: vi.fn().mockResolvedValue(new Blob(["%PDF"])),
}));
vi.mock("@reactive-resume/docx", () => ({ buildDocx: vi.fn().mockResolvedValue(new Blob(["docx"])) }));
vi.mock("@/libs/resume/section-title-locale", () => ({
	createSectionTitleResolverForLocale: vi.fn().mockResolvedValue(() => ""),
}));

const data: ResumeData = {
	...defaultResumeData,
	basics: { ...defaultResumeData.basics, name: "Rina Ayu" },
};
const resume = { id: "r1", name: "CV", slug: "cv", data };

beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
beforeEach(() => vi.clearAllMocks());

describe("useResumeExport", () => {
	it("tells the rating prompt when the owner downloads a PDF or a DOCX", async () => {
		const { result } = renderHook(() => useResumeExport(resume));
		await act(() => result.current.onDownloadPDF());
		await act(() => result.current.onDownloadDOCX());
		expect(mocks.download).toHaveBeenCalledTimes(2);
		expect(mocks.notify).toHaveBeenCalledTimes(2);
	});

	it("stays quiet on a public resume page, where the visitor is not the author", async () => {
		const publicResume = { username: "rina", slug: "cv" };
		const { result } = renderHook(() => useResumeExport(resume, { publicResumePdf: { publicResume } as never }));
		await act(() => result.current.onDownloadPDF());
		expect(mocks.download).toHaveBeenCalledTimes(1);
		expect(mocks.notify).not.toHaveBeenCalled();
	});
});
