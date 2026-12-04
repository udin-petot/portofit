// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { MobileTabs } from "./app-shell";

vi.mock("@tanstack/react-router", () => ({
	Link: ({
		to,
		children,
		activeOptions: _activeOptions,
		viewTransition: _viewTransition,
		...props
	}: Record<string, unknown>) => (
		<a href={to as string} {...props}>
			{children as React.ReactNode}
		</a>
	),
	useMatchRoute: () => () => false,
	useRouterState: () => "/dashboard",
}));
vi.mock("@/libs/auth/client", () => ({ authClient: { useSession: () => ({ data: null }) } }));
vi.mock("@/libs/orpc/client", () => ({ orpc: {} }));

beforeEach(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
afterEach(cleanup);

it("opens Other outside the tab bar, so the floating Help button cannot sit on top of it", () => {
	render(
		<I18nProvider i18n={i18n}>
			<MobileTabs />
		</I18nProvider>,
	);

	fireEvent.click(screen.getByRole("button", { name: /Other/ }));

	const transactions = screen.getByRole("link", { name: /Transactions/ });
	expect(transactions.closest("nav")).toBeNull();
	expect(screen.getByRole("button", { name: "Tutup menu" }).closest("nav")).toBeNull();
});
