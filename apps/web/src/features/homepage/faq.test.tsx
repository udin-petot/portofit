// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { Faq } from "./faq";
import { getLocaleMessages } from "@/libs/locale";

vi.mock("@tanstack/react-router", () => ({
	Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
		<a href={to} className={className}>
			{children}
		</a>
	),
}));

afterEach(cleanup);

async function questions(locale: string) {
	i18n.loadAndActivate(await getLocaleMessages(locale));
	render(
		<I18nProvider i18n={i18n}>
			<Faq />
		</I18nProvider>,
	);
	return screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
}

it("asks what the AI does right after who PortoFit is for", async () => {
	const list = await questions("en-US");

	expect(list.slice(0, 3)).toEqual(["Who is PortoFit for?", "What does PortoFit's AI do?", "Is PortoFit free?"]);
});

it("doesn't offer self-hosting, and keeps the credit to Reactive Resume", async () => {
	const list = await questions("en-US");

	expect(list).not.toContain("Can I host it myself?");
	expect(list).toContain("Is PortoFit open source?");
	expect(
		screen.getByText(/built on Reactive Resume, an open source resume builder by Amruth Pillai/),
	).toBeInTheDocument();
});

it("names the paid outcomes and the AI assistant in the Indonesian AI answer", async () => {
	await questions("id-ID");

	expect(screen.getByText("AI PortoFit bisa apa saja?")).toBeInTheDocument();
	expect(screen.getByText(/menyesuaikan resume dan surat lamaranmu.*skor kecocokan.*Asisten AI/)).toBeInTheDocument();
	expect(screen.queryByText("Bisakah saya menyimpannya sendiri?")).not.toBeInTheDocument();
});

it("does not claim a translation headcount", async () => {
	await questions("en-US");

	expect(screen.getByText(/available in Indonesian and English/)).toBeInTheDocument();
	expect(screen.queryByText(/translated into/i)).toBeNull();
	expect(screen.queryByText(/by volunteers/i)).toBeNull();
});
