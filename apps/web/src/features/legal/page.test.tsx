// @vitest-environment happy-dom

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { LegalPage } from "./page";

i18n.loadAndActivate({ locale: "id-ID", messages: {} });

describe("LegalPage", () => {
	it("gives every document link a 44 px touch target", () => {
		render(
			<I18nProvider i18n={i18n}>
				<LegalPage title="Syarat" summary="Ringkasan.">
					<p>Isi.</p>
				</LegalPage>
			</I18nProvider>,
		);

		const nav = screen.getByRole("navigation", { name: "Halaman hukum" });
		for (const link of within(nav).getAllByRole("link")) {
			expect(link.classList.contains("touch-target")).toBe(true);
			expect(link.classList.contains("relative")).toBe(true);
		}
	});
});
