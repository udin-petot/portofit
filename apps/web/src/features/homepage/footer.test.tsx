// @vitest-environment happy-dom

import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";

vi.mock("@tanstack/react-router", () => ({
	Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
		<a href={to} className={className}>
			{children}
		</a>
	),
}));

import { LandingFooter } from "./footer";

afterEach(cleanup);

it("keeps the licence credit but drops the community line and the app version", () => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	render(
		<I18nProvider i18n={i18n}>
			<LandingFooter />
		</I18nProvider>,
	);

	expect(screen.getByText(/Licensed under/)).toBeInTheDocument();
	expect(screen.queryByText(/By the community/)).toBeNull();
	expect(screen.queryByText(/· v\d/)).toBeNull();
	expect(screen.queryByRole("group", { name: "Bahasa / Language" })).toBeNull();
});
