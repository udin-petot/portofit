// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { t } from "@lingui/core/macro";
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

it("calls the offer's leave Cuti in Indonesian, not the Tinggalkan of leaving a page", async () => {
	i18n.loadAndActivate(await getLocaleMessages("id-ID"));
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient()}>
				<ManualOfferDialog open onOpenChange={vi.fn()} />
			</QueryClientProvider>
		</I18nProvider>,
	);

	expect(await screen.findByText("Cuti")).toBeVisible();
	expect(screen.queryByText("Tinggalkan")).not.toBeInTheDocument();
	// The page-leaving button keeps its own translation.
	expect(t`Leave`).toBe("Tinggalkan");
});
