// @vitest-environment happy-dom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { SupportLauncher } from "./support-launcher";

vi.mock("./chat-panel", () => ({ SupportChat: () => <p>chat</p> }));
vi.mock("@/features/feedback/feedback-form", () => ({
	FeedbackForm: ({ onDone }: { onDone: () => void }) => (
		<button type="button" onClick={onDone}>
			form
		</button>
	),
}));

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

	it("opens a feedback form from the help panel and comes back to the chat", async () => {
		renderLauncher();
		fireEvent.click(screen.getByRole("button", { name: "Help" }));
		fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
		expect(await screen.findByRole("button", { name: "form" })).toBeTruthy();
		expect(screen.getByRole("heading", { name: "Send feedback" })).toBeTruthy();

		fireEvent.click(screen.getByRole("button", { name: "Back to chat" }));
		expect(await screen.findByText("chat")).toBeTruthy();
		expect(screen.getByRole("heading", { name: "Help" })).toBeTruthy();
	});
});
