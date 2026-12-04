// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StartPage } from "./start-page";

const state = vi.hoisted(() => ({
	applications: [] as Record<string, unknown>[],
	remaining: 2,
	update: vi.fn(async (_input: unknown) => ({})),
	matchScore: vi.fn(async (_input: unknown) => ({ score: 72, strengths: ["React"], gaps: ["GraphQL"] })),
}));

vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => vi.fn(),
	Link: ({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) => (
		<a href={to} className={className}>
			{children}
		</a>
	),
}));
vi.mock("@/libs/orpc/client", () => {
	const query = (key: string, data: () => unknown) => ({
		queryOptions: () => ({ queryKey: [key], queryFn: async () => data() }),
		queryKey: () => [key],
		key: () => [key],
	});
	return {
		client: {},
		orpc: {
			applications: {
				list: query("applications", () => state.applications),
				update: { mutationOptions: () => ({ mutationFn: state.update }) },
				ai: {
					matchScore: { mutationOptions: () => ({ mutationFn: state.matchScore }) },
					prepare: { mutationOptions: () => ({ mutationFn: vi.fn() }) },
					parsePosting: { mutationOptions: () => ({ mutationFn: vi.fn() }) },
					searchPostings: { mutationOptions: () => ({ mutationFn: vi.fn() }) },
				},
				create: { mutationOptions: () => ({ mutationFn: vi.fn() }) },
			},
			documents: { list: query("documents", () => [{ id: "resume-1", type: "resume", name: "My resume" }]) },
			quota: {
				status: query("quota", () => ({
					periodStart: new Date(),
					resetAt: new Date("2026-12-07T00:00:00+07:00"),
					features: [{ feature: "job_match", limit: 3, used: 3 - state.remaining, remaining: state.remaining }],
				})),
			},
			billing: { balances: query("balances", () => ({ application: 1 })) },
			webAccess: { status: query("webAccess", () => ({ search: false })) },
			aiProviders: { list: query("providers", () => []) },
		},
	};
});

const base = { id: "app-1", role: "Frontend Engineer", company: "Mosaic Cloud", matchScore: null, aiMetadata: null };

beforeEach(() => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	state.applications = [];
	state.remaining = 2;
	state.update.mockClear();
	state.matchScore.mockClear();
});
afterEach(cleanup);

function renderPage(applicationId?: string) {
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
				<StartPage applicationId={applicationId} onChoose={vi.fn()} />
			</QueryClientProvider>
		</I18nProvider>,
	);
}

it("starts with the job; the later steps wait for it", () => {
	renderPage();

	expect(screen.getByRole("button", { name: /Paste a job posting/ })).toBeVisible();
	expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	expect(screen.queryByRole("button", { name: /Check my match/ })).not.toBeInTheDocument();
});

it("links the chosen resume to the job", async () => {
	state.applications = [{ ...base, resumeId: null, jobDescription: "React role" }];
	renderPage("app-1");

	await screen.findByRole("option", { name: "My resume" });
	fireEvent.change(screen.getByRole("combobox"), { target: { value: "resume-1" } });

	await waitFor(() => expect(state.update).toHaveBeenCalled());
	expect(state.update.mock.calls[0]?.[0]).toEqual({ id: "app-1", resumeId: "resume-1" });
});

it("scores the match from this week's free checks and shows what fits and what is missing", async () => {
	state.applications = [{ ...base, resumeId: "resume-1", jobDescription: "React role" }];
	renderPage("app-1");

	expect(await screen.findByText(/Free · 2 left this week/)).toBeVisible();
	fireEvent.click(screen.getByRole("button", { name: /Check my match/ }));

	expect(await screen.findByText("72")).toBeVisible();
	expect(screen.getByText("React")).toBeVisible();
	expect(screen.getByText("GraphQL")).toBeVisible();
	expect(state.matchScore.mock.calls[0]?.[0]).toEqual({ id: "app-1" });
	expect(screen.getByRole("button", { name: /Prepare this application/ })).toBeVisible();
});

it("says when the free checks come back instead of offering one", async () => {
	state.remaining = 0;
	state.applications = [{ ...base, resumeId: "resume-1", jobDescription: "React role" }];
	renderPage("app-1");

	expect(await screen.findByText(/free match checks are used up/)).toBeVisible();
	expect(screen.queryByRole("button", { name: /Check my match/ })).not.toBeInTheDocument();
	expect(screen.getByRole("button", { name: /Prepare this application/ })).toBeVisible();
});

it("sends a saved job without a posting to add one first", async () => {
	state.applications = [{ ...base, resumeId: "resume-1", jobDescription: null }];
	renderPage("app-1");

	expect(await screen.findByRole("link", { name: /Add the job posting/ })).toBeVisible();
	expect(screen.queryByRole("button", { name: /Check my match/ })).not.toBeInTheDocument();
});
