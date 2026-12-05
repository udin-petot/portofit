// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";

vi.mock("./scroll", () => ({
	SCENE: { numbers: 1, languages: 2, support: 3 },
	useLanding: (selector: (state: { activeScene: number; reducedMotion: boolean }) => unknown) =>
		selector({ activeScene: 0, reducedMotion: true }),
	prefersReducedMotion: () => true,
}));
vi.mock("./ui", () => ({ Doodle: () => null, labelClass: "" }));

import { Languages } from "./sections";

afterEach(cleanup);

it("does not claim a volunteer translation count", () => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	render(
		<I18nProvider i18n={i18n}>
			<Languages />
		</I18nProvider>,
	);

	expect(screen.getByText(/available in Indonesian and English/)).toBeInTheDocument();
	expect(screen.queryByText(/by volunteers/)).toBeNull();
	expect(screen.queryByText(/Translated into/)).toBeNull();
});
