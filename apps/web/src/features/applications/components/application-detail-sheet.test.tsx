// @vitest-environment happy-dom
import type { Application } from "../types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getLocaleMessages } from "@/libs/locale";

const mocks = vi.hoisted(() => ({ breakpoint: "mobile" }));

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@reactive-resume/ui/hooks/use-breakpoint", () => ({ useBreakpoint: () => mocks.breakpoint }));
vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		applications: {
			getById: { queryOptions: () => ({ queryKey: ["application"], queryFn: async () => null, enabled: false }) },
			update: { mutationOptions: () => ({ mutationFn: async () => ({}) }) },
		},
	},
}));
vi.mock("../use-application-actions", () => ({
	useApplicationActions: () => ({ moveTo: vi.fn(), close: vi.fn(), trash: { mutate: vi.fn(), isPending: false } }),
	useInvalidateApplications: () => vi.fn(),
}));
vi.mock("@/hooks/use-confirm", () => ({ useConfirm: () => async () => false }));
// The panel's sections have their own tests; here they only take up their place.
vi.mock("./detail/next-step-card", () => ({ NextStepCard: () => null }));
vi.mock("./detail/sent-documents", () => ({ SentDocuments: () => null }));
vi.mock("./detail/activity", () => ({ Activity: () => null }));
vi.mock("./application-notes", () => ({ ApplicationNotes: () => null }));
vi.mock("./interview-dialog", () => ({ InterviewDialog: () => null }));

const { ApplicationDetailSheet } = await import("./application-detail-sheet");

const base = {
	id: "app-1",
	status: "interview",
	role: "Frontend Developer",
	company: "PT Contoh",
	location: "Jakarta",
	activity: [],
	appliedAt: "2026-12-04T03:00:00.000Z",
	stageChangedAt: "2026-12-04T03:00:00.000Z",
	salary: null,
	source: null,
	contacts: [],
	tags: [],
	sourceUrl: "https://example.com/job",
	jobDescription: null,
	closedReason: null,
	requirements: [],
} as unknown as Application;

const mount = (application: Application) =>
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient()}>
				<ApplicationDetailSheet application={application} onOpenChange={vi.fn()} onEditDetails={vi.fn()} />
			</QueryClientProvider>
		</I18nProvider>,
	);

beforeEach(() => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	mocks.breakpoint = "mobile";
});
afterEach(cleanup);

describe("application panel footer", () => {
	it("holds only the workspace action, with what it is for", async () => {
		mount(base);

		const footer = (await screen.findByRole("button", { name: "Open workspace" })).closest("footer");
		expect(footer?.querySelectorAll("button, a")).toHaveLength(1);
		expect(footer?.textContent).toContain("Prepare this application and practise the interview in the workspace.");
	});

	it("moves closing the application into the options menu", async () => {
		mount(base);

		fireEvent.click(await screen.findByRole("button", { name: "Application options" }));
		expect(await screen.findByRole("menuitem", { name: /Close application/ })).toBeTruthy();
	});

	it("names the options menu in Indonesian like the app's other option menus", async () => {
		i18n.loadAndActivate(await getLocaleMessages("id-ID"));
		mount(base);

		expect(await screen.findByRole("button", { name: "Opsi lamaran" })).toBeTruthy();
	});
});

describe("application panel details", () => {
	it("shows no empty facts, only a way to add each one", async () => {
		mount(base);

		await screen.findByRole("button", { name: "Open workspace" });
		expect(screen.queryByText("—")).toBeNull();
		for (const name of ["Add salary", "Add source", "Add contact", "Add tag"])
			expect(screen.getByRole("button", { name })).toBeTruthy();
		expect(screen.queryByRole("textbox", { name: "Add a tag" })).toBeNull();
	});

	it("shows a fact once it has a value", async () => {
		mount({ ...base, salary: "Rp8 jt", tags: ["remote"] } as Application);

		expect(await screen.findByText("Rp8 jt")).toBeTruthy();
		expect(screen.getByText("remote")).toBeTruthy();
		expect(screen.queryByRole("button", { name: "Add salary" })).toBeNull();
	});

	it("opens the salary field straight from its add button", async () => {
		mount(base);

		fireEvent.click(await screen.findByRole("button", { name: "Add salary" }));
		expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Salary" }));
	});
});
