// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { LandingHeader } from "./header";
import { goToScene, SCENE, useLanding } from "./scroll";

vi.mock("./scroll", async (importOriginal) => ({
	...(await importOriginal<typeof import("./scroll")>()),
	goToScene: vi.fn(),
}));

vi.mock("./ui", () => ({ CtaLink: () => null }));
vi.mock("@/features/theme/provider", () => ({
	useTheme: () => ({ theme: "light", resolvedTheme: "light", setTheme: vi.fn(), toggleTheme: vi.fn() }),
}));

const openMenu = async () => {
	await act(async () => {
		fireEvent.click(screen.getByRole("button", { name: "Menu" }));
	});
	return screen.findByRole("dialog");
};

const renderHeader = () =>
	render(
		<I18nProvider i18n={i18n}>
			<LandingHeader />
		</I18nProvider>,
	);

describe("LandingHeader menu", () => {
	beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
	afterEach(cleanup);

	it("does not offer the incomplete English locale", () => {
		renderHeader();

		expect(screen.queryByRole("group", { name: "Bahasa / Language" })).toBeNull();
	});

	it("keeps the smallest navigation labels readable at 12 px", () => {
		renderHeader();

		expect(screen.getByRole("button", { name: "Menu" }).className).toContain("text-xs");
		expect(screen.getByRole("button", { name: "Tailor" }).className).toContain("text-xs");
	});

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
		const dialog = await openMenu();

		expect(within(dialog).getByRole("button", { name: "Tutup" })).toBeTruthy();
		spy.mockRestore();
	});

	it("opens as a drawer from the start edge with the scenes, the public pages and sign-in", async () => {
		act(() => useLanding.setState({ activeScene: SCENE.check }));
		renderHeader();
		const dialog = await openMenu();

		expect(dialog.getAttribute("data-side")).toBe("left");
		const story = within(dialog).getByRole("navigation", { name: "Story" });
		const scenes = within(story).getAllByRole("button");
		expect(scenes.map((button) => button.textContent)).toEqual([
			"Tailor",
			"Prepare",
			"Check",
			"Write",
			"Design",
			"Share",
			"Remember",
		]);
		expect(within(story).getByRole("button", { name: "Check" }).getAttribute("aria-current")).toBe("step");
		expect(within(story).getByRole("button", { name: "Tailor" }).hasAttribute("aria-current")).toBe(false);

		const links = within(dialog)
			.getAllByRole("link")
			.map((link) => [link.textContent, link.getAttribute("href")]);
		expect(links).toEqual([
			["Templates", "/templates"],
			["Pricing", "/harga"],
			["ATS checker", "/ats-checker"],
			["Sign in", "/auth/login"],
		]);
	});

	it("closes the drawer before scrolling to the picked scene", async () => {
		vi.mocked(goToScene).mockClear();
		renderHeader();
		const dialog = await openMenu();

		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Design" }));
		});

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await waitFor(() => expect(goToScene).toHaveBeenCalledExactlyOnceWith(SCENE.design, 0.04));
	});
});
