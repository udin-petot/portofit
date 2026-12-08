// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { FeedbackForm } from "./feedback-form";

const mocks = vi.hoisted(() => ({ submit: vi.fn(), toast: vi.fn(), done: vi.fn() }));
vi.mock("@/libs/orpc/client", () => ({ client: { feedback: { submit: mocks.submit } } }));
vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: mocks.toast } }));

const renderForm = () =>
	render(
		<I18nProvider i18n={i18n}>
			<FeedbackForm onDone={mocks.done} />
		</I18nProvider>,
	);

beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("FeedbackForm", () => {
	it("starts on Suggestion and needs a message before it sends", () => {
		renderForm();
		expect(screen.getByRole("radio", { name: "Suggestion" })).toHaveProperty("checked", true);
		expect(screen.getByRole("button", { name: "Send" })).toHaveProperty("disabled", true);
		fireEvent.change(screen.getByRole("textbox", { name: "Your feedback" }), { target: { value: "   " } });
		expect(screen.getByRole("button", { name: "Send" })).toHaveProperty("disabled", true);
	});

	it("sends the kind, the trimmed message and the page path, then hands back to the chat", async () => {
		mocks.submit.mockResolvedValue({ ok: true });
		renderForm();
		fireEvent.click(screen.getByRole("radio", { name: "Something's wrong" }));
		fireEvent.change(screen.getByRole("textbox", { name: "Your feedback" }), {
			target: { value: "  the download button hides behind Help  " },
		});
		fireEvent.click(screen.getByRole("button", { name: "Send" }));

		await waitFor(() =>
			expect(mocks.submit).toHaveBeenCalledWith({
				source: "bantuan",
				category: "masalah",
				message: "the download button hides behind Help",
				page: window.location.pathname,
			}),
		);
		await waitFor(() => expect(mocks.done).toHaveBeenCalled());
		expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ description: "Thanks, your feedback is in." }));
	});

	it("keeps the text when sending fails", async () => {
		mocks.submit.mockRejectedValue(new Error("offline"));
		renderForm();
		const box = screen.getByRole("textbox", { name: "Your feedback" });
		fireEvent.change(box, { target: { value: "add voice practice" } });
		fireEvent.click(screen.getByRole("button", { name: "Send" }));
		await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Could not send"));
		expect((box as HTMLTextAreaElement).value).toBe("add voice practice");
		expect(mocks.done).not.toHaveBeenCalled();
	});
});
