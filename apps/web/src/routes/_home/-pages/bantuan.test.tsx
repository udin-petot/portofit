// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-router", () => ({
	Link: ({ to, hash, children, ...props }: { to: string; hash?: string; children: ReactNode }) => (
		<a href={hash ? `${to}#${hash}` : to} {...props}>
			{children}
		</a>
	),
}));
// The plans as the live API returns them: one price per plan of every kind, so some repeat.
vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		billing: {
			plans: {
				queryOptions: () => ({
					queryKey: ["billing", "plans"],
					queryFn: async () => ({
						plans: [10_000, 10_000, 15_000, 27_000].map((priceIdr, index) => ({ code: `p${index}`, priceIdr })),
					}),
				}),
			},
		},
	},
}));

const { SupportPage } = await import("./bantuan");

beforeEach(() => i18n.loadAndActivate({ locale: "id-ID", messages: {} }));

it("points to the pricing page for prices instead of listing every plan's price", async () => {
	render(
		<QueryClientProvider client={new QueryClient()}>
			<I18nProvider i18n={i18n}>
				<SupportPage signedIn={false} />
			</I18nProvider>
		</QueryClientProvider>,
	);

	await new Promise((resolve) => setTimeout(resolve, 50));
	expect(document.body.textContent).not.toMatch(/Rp\s?[\d.]+ dan Rp/);
	expect(screen.getByRole("link", { name: "halaman Harga" }).getAttribute("href")).toBe("/harga");
});
