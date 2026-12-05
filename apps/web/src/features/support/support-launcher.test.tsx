// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { SupportLauncher } from "./support-launcher";

const renderLauncher = () =>
	render(
		<I18nProvider i18n={i18n}>
			<SupportLauncher />
		</I18nProvider>,
	);

describe("SupportLauncher", () => {
	beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));

	it("is a 44 px icon circle on a phone, so it covers less of the page it floats over", () => {
		renderLauncher();
		const button = screen.getByRole("button", { name: "Help" });

		expect(button.className).toContain("h-11");
		expect(button.className).toContain("max-sm:w-11");
		expect(button.className).toContain("max-sm:px-0");
		// The label is hidden visually on a phone only; it still names the button.
		expect(button.querySelector('[data-slot="support-label"]')?.className).toBe("max-sm:sr-only");
	});
});
