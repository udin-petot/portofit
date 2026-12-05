// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const state: { applications: unknown[]; facts: unknown[] } = { applications: [], facts: [] };

vi.mock("@tanstack/react-router", () => ({
	Link: ({
		to,
		search,
		children,
		className,
	}: {
		to: string;
		search?: object;
		children: ReactNode;
		className?: string;
	}) => (
		<a href={to} data-search={search ? JSON.stringify(search) : undefined} className={className}>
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

	it("brings the shortcuts back once the account has an application", async () => {
		state.applications = [{ id: "app-1", status: "applied", activity: [], appliedAt: new Date().toISOString() }];
		mount();

		expect(await screen.findByRole("list", { name: "Prepare" })).toBeTruthy();
		expect(await screen.findByText("Start here")).toBeTruthy();
		expect(screen.queryByText("Start with one job")).toBeNull();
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
