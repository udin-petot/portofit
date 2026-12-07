// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { BankPage } from "./bank";

vi.mock("@tanstack/react-router", () => ({
	Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
		<a href={to} className={className}>
			{children}
		</a>
	),
}));

const mount = (node: ReactNode) => render(<I18nProvider i18n={i18n}>{node}</I18nProvider>);

beforeEach(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
afterEach(cleanup);

it("shows the question bank as a page, with a rubric that opens in place", () => {
	mount(<BankPage />);

	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	expect(screen.getByRole("heading", { name: "Interview question bank" })).toBeVisible();
	const [first] = screen.getAllByRole("button", { expanded: false });
	if (!first) throw new Error("The bank has no questions");
	fireEvent.click(first);
	expect(first).toHaveAttribute("aria-expanded", "true");
	expect(screen.getByText("What's scored")).toBeVisible();
});

it("words the bank through the translation catalog, not an English-or-Indonesian switch", () => {
	// A locale without its own copy falls back to the English source, never to hard-coded Indonesian.
	i18n.loadAndActivate({ locale: "de-DE", messages: {} });
	mount(<BankPage />);

	expect(screen.getByRole("button", { name: "All" })).toBeVisible();
	expect(screen.getAllByText("Rubric").length).toBeGreaterThan(0);
	expect(screen.getByRole("link", { name: "Open applications" })).toBeVisible();
	expect(screen.getByText(/AI feedback needs the posting context/)).toBeVisible();
	expect(screen.queryByText("Semua")).not.toBeInTheDocument();
});

it("shows the whole reason once a question is open", () => {
	mount(<BankPage />);
	const [first] = screen.getAllByRole("button", { expanded: false });
	if (!first) throw new Error("The bank has no questions");
	const why = () => first.querySelector("span.text-ink-3:last-child");
	expect(why()).toHaveClass("line-clamp-2");

	fireEvent.click(first);
	expect(why()).not.toHaveClass("line-clamp-2");
});

it("gives the bank's filters and its link a 44 px target on touch screens", () => {
	mount(<BankPage />);

	for (const pill of screen.getAllByRole("button", { pressed: false })) expect(pill).toHaveClass("pointer-coarse:h-11");
	expect(screen.getByRole("link", { name: "Open applications" })).toHaveClass("pointer-coarse:min-h-11");
});
