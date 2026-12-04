// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { Support } from "./sections";
import { getLocaleMessages } from "@/libs/locale";

afterEach(cleanup);

async function renderReceipt(locale: string) {
	i18n.loadAndActivate(await getLocaleMessages(locale));
	const { container } = render(
		<I18nProvider i18n={i18n}>
			<Support />
		</I18nProvider>,
	);
	const receipt = container.querySelector("dl");
	if (!receipt) throw new Error("receipt list not found");
	return within(receipt);
}

it("doesn't list Coach or the assistant at Rp 0, since both are paid past the weekly allowance", async () => {
	const receipt = await renderReceipt("en-US");

	expect(receipt.queryByText("Career coach")).not.toBeInTheDocument();
	expect(receipt.queryByText("Assistant")).not.toBeInTheDocument();
	expect(receipt.getByText("Weekly AI allowance")).toBeInTheDocument();
});

it("names Coach messages among the paid packages", async () => {
	await renderReceipt("en-US");

	expect(screen.getByText(/interview practice and Coach messages/)).toBeInTheDocument();
});

it("shows the weekly allowance, not a free Coach, on the Indonesian receipt", async () => {
	const receipt = await renderReceipt("id-ID");

	expect(receipt.getByText("Jatah AI mingguan")).toBeInTheDocument();
	expect(receipt.queryByText("Coach karier")).not.toBeInTheDocument();
});
