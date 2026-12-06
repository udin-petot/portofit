// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { BankPage } from "./bank";
import { BANK_COUNT } from "./practice-bank";
import { PrepareCards } from "./today";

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

it("opens Prepare on its three places: coach, career profile and question bank", () => {
	mount(<PrepareCards />);

	const cards = within(screen.getByRole("list", { name: "Prepare" })).getAllByRole("link");
	expect(cards.map((card) => card.getAttribute("href"))).toEqual([
		"/dashboard/career/asisten/{-$conversationId}",
		"/dashboard/career/knowledge/facts",
		"/dashboard/career/bank",
	]);
	expect(cards[0]).toHaveTextContent("AI Assistant");
	expect(cards[1]).toHaveTextContent("Career Profile");
	expect(cards[2]).toHaveTextContent(`${BANK_COUNT} interview questions`);
});

it("shows the question bank as a page, with a rubric that opens in place", () => {
	mount(<BankPage />);

	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	expect(screen.getByRole("heading", { name: "IT interview question bank" })).toBeVisible();
	const [first] = screen.getAllByRole("button", { expanded: false });
	if (!first) throw new Error("The bank has no questions");
	fireEvent.click(first);
	expect(first).toHaveAttribute("aria-expanded", "true");
	expect(screen.getByText("What's scored")).toBeVisible();
});
