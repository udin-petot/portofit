// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { isSnoozed, notifyResumeDownloaded, snooze } from "./download-prompt";
import { DownloadRatingPrompt } from "./download-rating-dialog";

const mocks = vi.hoisted(() => ({ status: vi.fn(), submit: vi.fn(), toast: vi.fn() }));
vi.mock("@/libs/orpc/client", () => ({ client: { feedback: { status: mocks.status, submit: mocks.submit } } }));
vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: mocks.toast } }));

const DAY = 24 * 60 * 60 * 1000;

const renderPrompt = () =>
	render(
		<I18nProvider i18n={i18n}>
			<DownloadRatingPrompt delayMs={0} />
		</I18nProvider>,
	);

async function download() {
	await act(async () => {
		notifyResumeDownloaded();
		await new Promise((resolve) => setTimeout(resolve, 10));
	});
}

beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
beforeEach(() => {
	localStorage.clear();
	mocks.status.mockResolvedValue({ ratedDownload: false });
	mocks.submit.mockResolvedValue({ ok: true });
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("snooze", () => {
	it("holds the question for 30 days after Not now", () => {
		const now = Date.UTC(2026, 11, 8);
		expect(isSnoozed(now)).toBe(false);
		snooze(now);
		expect(isSnoozed(now + 29 * DAY)).toBe(true);
		expect(isSnoozed(now + 31 * DAY)).toBe(false);
	});

	it("treats an unreadable value as no snooze", () => {
		localStorage.setItem("portofit:feedback-download-snoozed-at", "nonsense");
		expect(isSnoozed(Date.now())).toBe(false);
	});
});

describe("DownloadRatingPrompt", () => {
	it("stays closed until a resume is downloaded", () => {
		renderPrompt();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(mocks.status).not.toHaveBeenCalled();
	});

	it("asks for 1–5 stars after a download and sends the rating with the comment and the page path", async () => {
		renderPrompt();
		await download();
		await screen.findByRole("dialog");

		const send = screen.getByRole("button", { name: "Send" });
		expect(send).toHaveProperty("disabled", true);

		fireEvent.click(screen.getByRole("radio", { name: "4 of 5" }));
		fireEvent.change(screen.getByRole("textbox"), { target: { value: "  more templates  " } });
		fireEvent.click(send);

		await waitFor(() =>
			expect(mocks.submit).toHaveBeenCalledWith({
				source: "download",
				rating: 4,
				message: "more templates",
				page: window.location.pathname,
			}),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		// Rated once: later downloads do not ask again, not even a status request.
		mocks.status.mockClear();
		await download();
		expect(mocks.status).not.toHaveBeenCalled();
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("does not ask an account that already rated", async () => {
		mocks.status.mockResolvedValue({ ratedDownload: true });
		renderPrompt();
		await download();
		await waitFor(() => expect(mocks.status).toHaveBeenCalled());
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("Not now closes it and holds it for 30 days", async () => {
		renderPrompt();
		await download();
		fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(isSnoozed(Date.now())).toBe(true);
		expect(mocks.submit).not.toHaveBeenCalled();

		await download();
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("keeps the dialog and the rating when sending fails", async () => {
		mocks.submit.mockRejectedValue(new Error("offline"));
		renderPrompt();
		await download();
		fireEvent.click(await screen.findByRole("radio", { name: "2 of 5" }));
		fireEvent.click(screen.getByRole("button", { name: "Send" }));
		await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error" })));
		expect(screen.getByRole("dialog")).toBeTruthy();
		expect(screen.getByRole("radio", { name: "2 of 5" })).toHaveProperty("checked", true);
	});
});
