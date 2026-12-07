// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { ExampleResult } from "./example-result";
import { getLocaleMessages } from "@/libs/locale";

afterEach(cleanup);

async function show(locale: string, compact = false) {
	i18n.loadAndActivate(await getLocaleMessages(locale));
	return render(
		<I18nProvider i18n={i18n}>
			<ExampleResult compact={compact} />
		</I18nProvider>,
	);
}

// UX-06: people were asked to pay before they had seen what a credit makes. The example shows one set of
// application files for the sample persona, labelled as an example so nobody takes it for their own data.
it("shows the three files one application credit makes, labelled as an example", async () => {
	await show("id-ID");

	expect(screen.getByText("Contoh")).toBeVisible();
	expect(screen.getByText(/Bukan data kamu/)).toBeVisible();
	for (const name of ["Resume disesuaikan", "Surat lamaran", "Skor kecocokan"])
		expect(screen.getByRole("heading", { name })).toBeVisible();
	expect(screen.getByText("Sebelum")).toBeVisible();
	expect(screen.getByText("82")).toBeVisible();

	const requirements = within(screen.getByRole("list"));
	expect(requirements.getAllByRole("listitem")).toHaveLength(3);
	expect(requirements.getByText(/belum terlihat di resume/)).toBeVisible();
});

it("keeps the dialog's example short: the tailored line, the opening and the score", async () => {
	await show("id-ID", true);

	expect(screen.getByRole("heading", { name: "Resume disesuaikan" })).toBeVisible();
	expect(screen.getByText("82")).toBeVisible();
	expect(screen.queryByText("Sebelum")).toBeNull();
	expect(screen.queryByRole("list")).toBeNull();
});

it("reads in English for English readers", async () => {
	await show("en-US");

	expect(screen.getByText("Example")).toBeVisible();
	expect(screen.getByRole("heading", { name: "Tailored resume" })).toBeVisible();
});
