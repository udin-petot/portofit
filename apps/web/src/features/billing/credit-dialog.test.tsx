// @vitest-environment happy-dom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CreditDialog } from "./credit-dialog";
import { closeCreditDialog, notifyCreditRequired } from "./credit-gate";
import { getLocaleMessages } from "@/libs/locale";

vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		billing: {
			plans: {
				queryOptions: () => ({
					queryKey: ["plans"],
					queryFn: async () => ({ plans: [{ kind: "application", name: "Lamaran", priceIdr: 10_000 }] }),
				}),
			},
		},
	},
}));

afterEach(() => {
	act(() => closeCreditDialog());
	cleanup();
});

async function openPaywall(locale: string, kind: "application" | "interview" | "coach") {
	i18n.loadAndActivate(await getLocaleMessages(locale));
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient()}>
				<CreditDialog />
			</QueryClientProvider>
		</I18nProvider>,
	);
	act(() => notifyCreditRequired(kind));
}

it.each([
	["application", "Get a tailored resume for this job"],
	["interview", "Practise this interview with AI feedback"],
	["coach", "Keep going with Coach"],
] as const)("names what a %s credit buys instead of saying it is used up", async (kind, title) => {
	await openPaywall("en-US", kind);

	expect(await screen.findByRole("heading", { name: title })).toBeVisible();
	expect(screen.queryByText(/used up$/)).not.toBeInTheDocument();
});

it("shows the package and price without a warning icon", async () => {
	await openPaywall("id-ID", "application");

	expect(await screen.findByText("Dapatkan resume yang disesuaikan untuk lowongan ini")).toBeVisible();
	expect(await screen.findByText(/Lamaran ·/)).toBeVisible();
	expect(screen.getByRole("dialog").querySelector("svg.text-warn-text")).toBeNull();
});
