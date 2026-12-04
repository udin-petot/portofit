// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ManualOfferDialog } from "./manual-offer-dialog";
import { getLocaleMessages } from "@/libs/locale";

vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		career: {
			saveOffer: { mutationOptions: () => ({ mutationFn: vi.fn() }) },
			savedItems: { queryKey: () => ["saved-items"] },
		},
	},
}));
vi.mock("@/features/applications/queries", () => ({
	applicationsListQueryOptions: () => ({ queryKey: ["applications"], queryFn: async () => [] }),
}));

afterEach(cleanup);

async function openDialog(locale: string) {
	i18n.loadAndActivate(await getLocaleMessages(locale));
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient()}>
				<ManualOfferDialog open onOpenChange={vi.fn()} />
			</QueryClientProvider>
		</I18nProvider>,
	);
}

it("asks for the learning budget in the offer's pay period, as the comparison shows it", async () => {
	await openDialog("en-US");

	const field = await screen.findByText("Learning budget");
	expect(field.parentElement).toHaveTextContent("Same pay period as the base salary");
	expect(field.parentElement).not.toHaveTextContent(/per year/i);
});

it("calls the offer's leave Cuti in Indonesian, not the Tinggalkan of leaving a page", async () => {
	await openDialog("id-ID");

	expect(await screen.findByText("Cuti")).toBeVisible();
	expect(screen.queryByText("Tinggalkan")).not.toBeInTheDocument();
});
