// @vitest-environment happy-dom
import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";

vi.mock("@tanstack/react-router", () => ({
	useRouterState: () => "/auth/login",
	Outlet: () => <form aria-label="Sign in" />,
	Link: ({ to, ...props }: ComponentProps<"a"> & { to: string }) => (
		// oxlint-disable-next-line jsx-a11y/anchor-has-content -- The Link mock forwards children through props.
		<a href={to} {...props} />
	),
}));

const { AuthLayout } = await import("./layout");

beforeEach(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));

it("puts the form in the page's main landmark, with a skip link to it first", () => {
	const { container } = render(
		<I18nProvider i18n={i18n}>
			<AuthLayout />
		</I18nProvider>,
	);

	const main = screen.getByRole("main");
	expect(main.id).toBe("main-content");
	expect(main.contains(screen.getByRole("form", { name: "Sign in" }))).toBe(true);

	const firstLink = container.querySelector("a");
	expect(firstLink?.textContent).toBe("Skip to main content");
	expect(firstLink?.getAttribute("href")).toBe("#main-content");
});
