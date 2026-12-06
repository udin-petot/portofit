// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { TemplateGallery } from "./gallery";

// The site header needs the router; the gallery only has to put it on the page.
vi.mock("@/routes/_home/-sections/header", () => ({ Header: () => <header>site header</header> }));

const renderGallery = () =>
	render(
		<I18nProvider i18n={i18n}>
			<TemplateGallery />
		</I18nProvider>,
	);

const cards = () => within(screen.getByRole("list", { name: "Templates" })).getAllByRole("listitem");

describe("TemplateGallery", () => {
	beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
	afterEach(cleanup);

	// It used to ship its own header, so the gallery had no way back to the rest of the site.
	it("sits under the site header", () => {
		renderGallery();

		expect(screen.getByText("site header")).toBeTruthy();
	});

	// The gallery is outside the marketing layout, which is where the other public pages get their skip link (A-07).
	it("starts with a skip link to the content", () => {
		renderGallery();

		const [first] = screen.getAllByRole("link");
		expect(first?.textContent).toBe("Skip to main content");
		expect(first?.getAttribute("href")).toBe("#main-content");
		expect(document.getElementById("main-content")).toBeTruthy();
	});

	// Every card used to repeat a capitalised "Preview" label and a paragraph of description.
	it("labels each card with its name and layout only", () => {
		renderGallery();

		expect(cards()).toHaveLength(22);
		expect(screen.queryByText("Preview")).toBeNull();
		const formal = cards().find((card) => card.textContent?.startsWith("Formal"));
		const studio = cards().find((card) => card.textContent?.startsWith("Studio"));
		expect(formal?.textContent).toBe("FormalOne column · ATS-safe");
		expect(studio?.textContent).toBe("StudioTwo columns");
	});

	it("filters by layout with the editor's chips", async () => {
		renderGallery();

		expect(screen.getByText("22 of 22 shown")).toBeTruthy();
		await act(async () => {
			fireEvent.click(screen.getByRole("radio", { name: "Two columns" }));
		});

		expect(cards()).toHaveLength(7);
		expect(screen.getByText("7 of 22 shown")).toBeTruthy();
	});

	// Two cards to a row on a phone, four on a wide screen: the first four are on screen at load.
	it("loads the first row of images eagerly", () => {
		renderGallery();

		const loading = screen.getAllByRole("img").map((image) => image.getAttribute("loading"));
		expect(loading.slice(0, 4)).toEqual(["eager", "eager", "eager", "eager"]);
		expect(loading[4]).toBe("lazy");
	});
});
