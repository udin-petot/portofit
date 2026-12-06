// @vitest-environment happy-dom
import type { Application } from "../../types";
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-router", () => ({
	Link: ({ children, className }: { children: ReactNode; className?: string }) => (
		<a href="/" className={className}>
			{children}
		</a>
	),
	useNavigate: () => vi.fn(),
}));
vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		documents: { list: { queryOptions: () => ({ queryKey: ["documents"], queryFn: async () => [] }) } },
		applications: { update: { mutationOptions: () => ({ mutationFn: async () => ({}) }) } },
		coverLetters: { create: { mutationOptions: () => ({ mutationFn: async () => ({ id: "letter-1" }) }) } },
	},
}));
vi.mock("@/dialogs/store", () => ({ useDialogStore: () => vi.fn() }));
vi.mock("../../use-application-actions", () => ({
	useInvalidateApplications: () => vi.fn(),
	useApplicationActions: () => ({}),
}));

const { SentDocuments } = await import("./sent-documents");
const { OpenWorkspaceButton } = await import("../application-detail-sheet");

const application = {
	id: "app-1",
	status: "saved",
	role: "Frontend Developer",
	company: "PT Contoh",
	activity: [],
	appliedAt: new Date().toISOString(),
	resumeId: null,
	coverLetterId: null,
	resumeFileUrl: null,
	coverLetterUrl: null,
} as unknown as Application;

const mount = (node: ReactNode) =>
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
		</I18nProvider>,
	);

// The primary button style is the solid accent fill.
const isPrimary = (element: HTMLElement) => element.className.split(/\s+/).includes("bg-accent");

beforeEach(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
afterEach(cleanup);

describe("application panel", () => {
	it("keeps the panel's document buttons secondary", () => {
		mount(<SentDocuments application={application} disabled={false} />);

		expect(isPrimary(screen.getByRole("button", { name: "Copy a resume" }))).toBe(false);
		expect(isPrimary(screen.getByRole("button", { name: "Write a letter" }))).toBe(false);
	});

	it("offers only attachments once the application has been sent", () => {
		mount(<SentDocuments application={{ ...application, status: "applied" } as Application} disabled={false} />);

		expect(screen.queryByRole("button", { name: "Copy a resume" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Write a letter" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Attach a file instead" })).toBeNull();
		expect(screen.getByText("Attach a resume file (PDF)")).toBeTruthy();
		expect(screen.getByText("Attach a cover letter file (PDF)")).toBeTruthy();
	});

	it("makes the workspace the panel's one primary action", () => {
		mount(<OpenWorkspaceButton application={application} />);

		expect(isPrimary(screen.getByRole("button", { name: "Open workspace" }))).toBe(true);
	});

	it("says what the workspace is for", () => {
		mount(<OpenWorkspaceButton application={application} />);

		const button = screen.getByRole("button", { name: "Open workspace" });
		const hint = document.getElementById(button.getAttribute("aria-describedby") ?? "");
		expect(hint?.textContent).toBe("Prepare this application and practise the interview in the workspace.");
	});
});
