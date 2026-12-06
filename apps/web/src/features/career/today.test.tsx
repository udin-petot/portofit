// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const state: { applications: unknown[]; facts: unknown[] } = { applications: [], facts: [] };

vi.mock("@tanstack/react-router", () => ({
	Link: ({
		to,
		search,
		params,
		children,
		className,
	}: {
		to: string;
		search?: object;
		params?: object;
		children: ReactNode;
		className?: string;
	}) => (
		<a
			href={to}
			data-search={search ? JSON.stringify(search) : undefined}
			data-params={params ? JSON.stringify(params) : undefined}
			className={className}
		>
			{children}
		</a>
	),
	useRouteContext: () => ({ session: { user: { timezone: "UTC" } } }),
}));
vi.mock("@/libs/orpc/client", () => {
	const query = (key: string, read: () => unknown) => () => ({ queryKey: [key], queryFn: async () => read() });
	return {
		orpc: {
			applications: { list: { queryOptions: query("applications", () => state.applications) } },
			career: {
				facts: { queryOptions: query("facts", () => state.facts) },
				savedItems: { queryOptions: query("saved", () => []) },
			},
		},
	};
});

const { TodayPage } = await import("./today");

const mount = () =>
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
				<TodayPage />
			</QueryClientProvider>
		</I18nProvider>,
	);

beforeEach(() => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	state.applications = [];
	state.facts = [];
});
afterEach(cleanup);

describe("Prepare overview", () => {
	it("gives a new account one invitation and no shortcut cards", async () => {
		mount();

		expect(await screen.findByText("Start with one job")).toBeTruthy();
		expect(screen.getByRole("link", { name: /Add my first job/ })).toBeTruthy();
		expect(screen.queryByText("Start here")).toBeNull();
		expect(screen.queryByRole("list", { name: "Prepare" })).toBeNull();
	});

	// Saving a job tailors nothing by itself: that needs a linked resume and a credit, so the invitation promises one place.
	it("invites with one benefit, not a list of features", async () => {
		mount();

		const card = (await screen.findByText("Start with one job")).closest("section");
		expect(card?.textContent).toContain(
			"Save the job you're chasing. Everything you prepare for it then lives in one place.",
		);
		expect(card?.textContent).not.toMatch(/tailor|match score/i);
		// The title and the sentence under it must not say "the job you're chasing" twice.
		expect(card?.textContent?.match(/chasing/g)).toHaveLength(1);
	});

	// The invitation says to save the job, so the form opens on "not applied yet", not on "applied".
	it("opens the add form on a saved job from the invitation", async () => {
		mount();

		const invite = await screen.findByRole("link", { name: /Add my first job/ });
		expect(JSON.parse(invite.getAttribute("data-search") ?? "{}")).toEqual({ create: "saved" });
	});

	// The three shortcut cards only repeated the tabs above them, so the overview never shows them (decided 2026-12-06).
	it("shows no shortcut cards once the account has an application", async () => {
		state.applications = [{ id: "app-1", status: "applied", activity: [], appliedAt: new Date().toISOString() }];
		mount();

		expect(await screen.findByText("Start here")).toBeTruthy();
		expect(screen.queryByRole("list", { name: "Prepare" })).toBeNull();
		expect(screen.queryByText("Start with one job")).toBeNull();
	});

	// It used to show only the soonest interview, in a side card.
	it("lists every interview still to come, soonest first, each opening its workspace", async () => {
		const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
		const interview = (id: string, days: number, kind: string) => ({
			id,
			type: "interview",
			at: at(days),
			kind,
			durationMinutes: 60,
		});
		state.facts = [{ id: "fact-1" }];
		state.applications = [
			{ id: "app-1", company: "Northwind", status: "interview", activity: [interview("i-3", 8, "onsite")] },
			{
				id: "app-2",
				company: "Sinar Data",
				status: "interview",
				activity: [interview("i-1", 1, "screening"), interview("i-old", -3, "behavioral")],
			},
			{ id: "app-3", company: "Closed Co", status: "closed", activity: [interview("i-x", 2, "technical")] },
		];
		mount();

		const list = await screen.findByRole("list", { name: "Coming up" });
		const rows = within(list).getAllByRole("link");
		expect(rows).toHaveLength(2);
		expect(rows[0]).toHaveTextContent("Sinar Data");
		expect(rows[1]).toHaveTextContent("Northwind");
		expect(rows[0]?.getAttribute("href")).toBe("/dashboard/applications/$applicationId/{-$tab}");
		expect(JSON.parse(rows[0]?.getAttribute("data-params") ?? "{}")).toEqual({
			applicationId: "app-2",
			tab: "prepare",
		});
	});

	it("says when no interview is scheduled and offers the question bank", async () => {
		state.facts = [{ id: "fact-1" }];
		state.applications = [{ id: "app-1", status: "applied", activity: [], appliedAt: new Date().toISOString() }];
		mount();

		expect(await screen.findByText("No interviews scheduled yet.")).toBeTruthy();
		const bank = screen.getByRole("link", { name: "Practise with the question bank" });
		expect(bank.getAttribute("href")).toBe("/dashboard/career/bank");
	});

	it("points the start button at the next step once the first is done", async () => {
		state.applications = [{ id: "app-1", status: "applied", activity: [], appliedAt: new Date().toISOString() }];
		mount();

		const next = await screen.findByRole("link", { name: "Add my first experience" });
		expect(next.getAttribute("href")).toBe("/dashboard/career/knowledge/facts");
		expect(screen.queryByRole("link", { name: "Add my first job" })).toBeNull();
	});

	it("keeps the start button on the job while that step is open", async () => {
		state.facts = [{ id: "fact-1" }];
		mount();

		const next = await screen.findByRole("link", { name: "Add my first job" });
		expect(next.getAttribute("href")).toBe("/dashboard/applications");
		expect(JSON.parse(next.getAttribute("data-search") ?? "{}")).toEqual({ create: "saved" });
	});
});
