// @vitest-environment happy-dom
import type { ComponentType } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { Route } from "./route";

let path = "/dashboard/career/";

vi.mock("@tanstack/react-router", () => ({
	createFileRoute: () => (options: unknown) => ({ options }),
	Link: ({
		to,
		children,
		activeOptions,
	}: {
		to: string;
		children: React.ReactNode;
		activeOptions?: { exact?: boolean };
	}) => (
		<a href={to} data-exact={String(Boolean(activeOptions?.exact))}>
			{children}
		</a>
	),
	Outlet: () => null,
	useMatchRoute:
		() =>
		({ to, fuzzy }: { to: string; fuzzy: boolean }) =>
			fuzzy ? path.startsWith(to) : path === to,
}));
vi.mock("motion/react", () => ({ m: { span: () => null } }));

beforeEach(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
afterEach(cleanup);

function renderAt(pathname: string) {
	path = pathname;
	const Layout = (Route as unknown as { options: { component: ComponentType } }).options.component;
	render(
		<I18nProvider i18n={i18n}>
			<Layout />
		</I18nProvider>,
	);
}

it("names AI Assistant in the header on AI Assistant's pages, the item the sidebar marks there", () => {
	renderAt("/dashboard/career/asisten/conversation-1");

	expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("AI Assistant");
	expect(screen.getAllByText("Ask about your search, a document, or an interview you have coming up.")).toHaveLength(1);
});

// The page's subtitle, its start card or its shortcut cards already say what Overview holds; a third line repeated them.
it("adds no hint under the tabs on Overview", () => {
	renderAt("/dashboard/career/");

	expect(screen.getByRole("banner").querySelectorAll("p")).toHaveLength(1);
});

it("keeps the hint under the tabs on the other places", () => {
	renderAt("/dashboard/career/knowledge/facts");

	expect(
		screen.getByText(
			"Your experience, stories and work preferences. The AI assistant and interview practice use them.",
		),
	).toBeTruthy();
});

it("keeps Prepare as the header everywhere else under it", () => {
	renderAt("/dashboard/career/bank");

	expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Prepare");
});

it("matches the place pills exactly, so the router never marks Overview current on every page", () => {
	renderAt("/dashboard/career/bank");

	for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("data-exact", "true");
});

it("leaves the question bank's hint to the page, which already says it once", () => {
	renderAt("/dashboard/career/bank");

	expect(screen.queryByText(/Interview questions with what is scored/)).toBeNull();
});
