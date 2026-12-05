// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const renderTabs = () =>
	render(
		<I18nProvider i18n={i18n}>
			<MobileTabs />
		</I18nProvider>,
	);

const openOther = async () => {
	const trigger = screen.getByRole("button", { name: /Other/ });
	await act(async () => {
		trigger.focus();
		fireEvent.click(trigger);
	});
	return { trigger, menu: await screen.findByRole("dialog", { name: "Other" }) };
};

it("opens Other outside the tab bar, so the floating Help button cannot sit on top of it", async () => {
	renderTabs();
	const { menu } = await openOther();

	expect(menu.closest("nav")).toBeNull();
	expect(screen.getByRole("link", { name: /Transactions/ }).closest("nav")).toBeNull();
});

it("reports whether Other is open and which panel it controls", async () => {
	renderTabs();
	const trigger = screen.getByRole("button", { name: /Other/ });
	expect(trigger.getAttribute("aria-expanded")).toBe("false");

	const { menu } = await openOther();

	expect(trigger.getAttribute("aria-expanded")).toBe("true");
	expect(trigger.getAttribute("aria-controls")).toBe(menu.id);
});

it("moves focus into the menu, closes on Escape, and hands focus back to Other", async () => {
	renderTabs();
	const { trigger, menu } = await openOther();
	await waitFor(() => expect(menu.contains(document.activeElement)).toBe(true));

	await act(async () => {
		fireEvent.keyDown(document.activeElement ?? menu, { key: "Escape" });
	});

	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	await waitFor(() => expect(document.activeElement).toBe(trigger));
});

it("names its close control through the translation catalog", async () => {
	renderTabs();
	const { menu } = await openOther();

	// The source string is English; the old hardcoded Indonesian label would not match.
	expect(screen.getByRole("button", { name: "Close menu" }).closest('[role="dialog"]')).toBe(menu);
});
