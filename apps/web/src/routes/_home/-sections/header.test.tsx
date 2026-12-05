// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { Header } from "./header";

vi.mock("@tanstack/react-router", () => ({
	Link: ({ to, children, ...props }: Record<string, unknown>) => (
		<a href={to as string} {...props}>
			{children as React.ReactNode}
		</a>
	),
}));
vi.mock("@/features/theme/provider", () => ({
	useTheme: () => ({ theme: "light", resolvedTheme: "light", setTheme: vi.fn(), toggleTheme: vi.fn() }),
}));

beforeEach(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
afterEach(cleanup);

const renderHeader = () =>
	render(
		<I18nProvider i18n={i18n}>
			<Header />
		</I18nProvider>,
	);

describe("public page header", () => {
	it("does not offer the incomplete English locale", () => {
		renderHeader();

		// The picker renders as a button with role="combobox", so look it up by its label rather than by role.
		expect(screen.queryByLabelText("Change language")).toBeNull();
		expect(screen.getByRole("link", { name: "Templates" })).toBeTruthy();
	});
});
