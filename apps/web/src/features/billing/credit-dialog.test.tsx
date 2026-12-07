// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
					queryFn: async () => ({
						plans: [
							{ code: "lamaran-1", kind: "application", name: "Lamaran", description: null, priceIdr: 10_000 },
							// The stored name predates the rename; the dialog shows the plan copy instead.
							{ code: "coach-20", kind: "coach", name: "Paket Coach 20", description: null, priceIdr: 12_000 },
						],
					}),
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
	["coach", "Keep going with the AI Assistant"],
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

it("names the AI Assistant package from the plan copy, not the stored plan name", async () => {
	await openPaywall("id-ID", "coach");

	expect(await screen.findByText(/Paket Asisten AI 20 ·/)).toBeVisible();
	expect(screen.queryByText(/Paket Coach 20/)).not.toBeInTheDocument();
});

// UX-06: the application paywall offers the example result before asking for money, folded so the dialog stays short.
it("offers an example of the files before the application paywall asks for money", async () => {
	await openPaywall("id-ID", "application");

	const toggle = await screen.findByRole("button", { name: "Lihat contoh hasil" });
	expect(toggle).toHaveAttribute("aria-expanded", "false");
	fireEvent.click(toggle);
	expect(await screen.findByRole("button", { name: "Tutup contoh" })).toHaveAttribute("aria-expanded", "true");
	expect(await screen.findByRole("heading", { name: "Skor kecocokan" })).toBeVisible();
});

it.each(["interview", "coach"] as const)("shows no application example on the %s paywall", async (kind) => {
	await openPaywall("id-ID", kind);

	await screen.findByRole("dialog");
	expect(screen.queryByRole("button", { name: "Lihat contoh hasil" })).toBeNull();
});
