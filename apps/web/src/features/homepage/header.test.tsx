// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { LandingHeader } from "./header";

vi.mock("./ui", () => ({ CtaLink: () => null }));
vi.mock("@/features/locale/toggle", () => ({ LocaleToggle: () => null }));
vi.mock("@/features/theme/provider", () => ({
	useTheme: () => ({ theme: "light", resolvedTheme: "light", setTheme: vi.fn(), toggleTheme: vi.fn() }),
}));

const renderHeader = () =>
	render(
		<I18nProvider i18n={i18n}>
			<LandingHeader />
		</I18nProvider>,
	);

describe("LandingHeader menu", () => {
	beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
	afterEach(cleanup);

	it("reports whether the menu is open and which panel it controls", async () => {
		renderHeader();
		const trigger = screen.getByRole("button", { name: "Menu" });
		expect(trigger.getAttribute("aria-expanded")).toBe("false");

		await act(async () => {
			fireEvent.click(trigger);
		});

		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		const dialog = await screen.findByRole("dialog");
		expect(trigger.getAttribute("aria-controls")).toBe(dialog.id);
	});

	it("names the close button through the translation catalog", async () => {
		// Stand in for the id-ID catalog: only "Close" is translated, so a hardcoded English label would show through.
		const translate = i18n._.bind(i18n);
		const spy = vi.spyOn(i18n, "_").mockImplementation(((...args: Parameters<typeof i18n._>) => {
			const descriptor: unknown = args[0];
			const message =
				typeof descriptor === "object" && descriptor ? (descriptor as { message?: string }).message : descriptor;
			return message === "Close" ? "Tutup" : translate(...args);
		}) as typeof i18n._);

		renderHeader();
		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Menu" }));
		});
		const dialog = await screen.findByRole("dialog");

		expect(within(dialog).getByRole("button", { name: "Tutup" })).toBeTruthy();
		spy.mockRestore();
	});
});
