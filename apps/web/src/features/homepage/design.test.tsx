// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { Design } from "./design";
import { useLanding } from "./scroll";

const renderDesign = () =>
	render(
		<I18nProvider i18n={i18n}>
			<Design />
		</I18nProvider>,
	);

const linkBlock = (container: HTMLElement) =>
	container.querySelector<HTMLElement>('[data-slot="design-templates-link"]');

describe("Design scene templates link", () => {
	beforeAll(() => {
		i18n.loadAndActivate({ locale: "en-US", messages: {} });
		// Mount the scene straight away instead of waiting for it to scroll near.
		vi.stubGlobal("IntersectionObserver", undefined);
	});
	afterEach(() => {
		cleanup();
		act(() => useLanding.setState({ designZoomed: false }));
	});

	it("takes no taps or focus while the template tabs are showing", () => {
		act(() => useLanding.setState({ designZoomed: false }));
		const { container } = renderDesign();

		const block = linkBlock(container);
		expect(block?.hasAttribute("inert")).toBe(true);
		expect(block?.querySelector("a")?.className).not.toContain("pointer-events-auto");
	});

	it("becomes a working link once the scene has zoomed out", () => {
		act(() => useLanding.setState({ designZoomed: true }));
		const { container } = renderDesign();

		const block = linkBlock(container);
		expect(block?.hasAttribute("inert")).toBe(false);
		const link = block?.querySelector("a");
		expect(link?.getAttribute("href")).toBe("/templates");
		expect(link?.className).toContain("pointer-events-auto");
	});
});
