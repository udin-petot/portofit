// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";

i18n.loadAndActivate({ locale: "en", messages: {} });

const refetch = vi.fn();
const failed = { data: undefined, isLoading: false, isError: true, refetch };
let queryResult: Record<string, unknown> = failed;

vi.mock("@tanstack/react-query", () => ({
	useQuery: () => queryResult,
	useMutation: () => ({ mutateAsync: vi.fn() }),
	useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => vi.fn(),
}));

vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		billing: {
			plans: { queryOptions: () => ({}) },
			buyer: { queryOptions: () => ({}) },
			createOrder: { mutationOptions: () => ({}) },
		},
	},
}));

const { HowToPay, PlanList, PricingBody } = await import("./pricing");

const renderInI18n = (node: React.ReactNode) => render(<I18nProvider i18n={i18n}>{node}</I18nProvider>);

const manualSteps = [/down to the last three digits/, /Upload the proof/, /Payment proofs are checked by hand/];

describe("HowToPay", () => {
	it("does not promise a payment flow before the server says which one is active", () => {
		renderInI18n(<HowToPay />);

		for (const step of manualSteps) expect(screen.queryByText(step)).toBeNull();
		expect(screen.queryByText(/Tidak ada bukti yang perlu diunggah/)).toBeNull();
		expect(screen.getByRole("heading", { name: "How to pay" })).toBeTruthy();
		expect(screen.getByText("Refund Policy")).toBeTruthy();
	});

	it("shows the manual steps when the server reports the manual flow", () => {
		renderInI18n(<HowToPay gateway="manual" />);

		for (const step of manualSteps) expect(screen.getByText(step)).toBeTruthy();
	});

	it("shows the automatic steps for a payment gateway", () => {
		renderInI18n(<HowToPay gateway="paywuz" />);

		expect(screen.getByText(/Tidak ada bukti yang perlu diunggah/)).toBeTruthy();
		for (const step of manualSteps) expect(screen.queryByText(step)).toBeNull();
	});
});

describe("PricingBody", () => {
	it("leaves the manual steps out while the plans have not loaded, as in the prerendered page", () => {
		renderInI18n(<PricingBody signedIn={false} />);

		for (const step of manualSteps) expect(screen.queryByText(step)).toBeNull();
	});
});

describe("PlanList", () => {
	it("menampilkan pesan dan tombol coba lagi saat paket gagal dimuat", () => {
		render(
			<I18nProvider i18n={i18n}>
				<PlanList signedIn />
			</I18nProvider>,
		);

		expect(screen.getByRole("alert")).toBeTruthy();
		expect(screen.getByText("Packages couldn't be loaded.")).toBeTruthy();
		fireEvent.click(screen.getByText("Try again"));
		expect(refetch).toHaveBeenCalledTimes(1);
	});
});

describe("PlanList tier cards", () => {
	it("names the plan on every buy button and strikes no price it cannot compute from unit prices", () => {
		queryResult = {
			data: {
				gateway: "paywuz",
				plans: [
					{
						code: "karier-lengkap",
						name: "Karier Lengkap",
						kind: "bundle",
						priceIdr: 35_000,
						compareAtIdr: 68_000,
						description: null,
						items: [
							{ kind: "application", credits: 3 },
							{ kind: "interview", credits: 2 },
							{ kind: "coach", credits: 30 },
						],
					},
					{
						code: "lamaran",
						name: "Lamaran",
						kind: "application",
						priceIdr: 10_000,
						compareAtIdr: null,
						description: null,
						items: [{ kind: "application", credits: 1 }],
					},
					{
						code: "coach-20",
						name: "Paket Coach 20",
						kind: "coach",
						priceIdr: 12_000,
						compareAtIdr: null,
						description: null,
						items: [{ kind: "coach", credits: 20 }],
					},
				],
			},
			isLoading: false,
			isError: false,
			refetch,
		};
		try {
			renderInI18n(<PlanList signedIn />);

			expect(screen.getByRole("button", { name: "Buy Complete Career Bundle" })).toBeTruthy();
			expect(screen.getByRole("button", { name: "Buy Resume + Cover Letter per Application" })).toBeTruthy();
			expect(screen.getByText("Most popular").closest("article")?.textContent).toContain("AI Assistant 20 Messages");
			expect(screen.queryByText(/Save \d+%/)).toBeNull();
			expect(screen.queryByText(/68\.000/)).toBeNull();
		} finally {
			queryResult = failed;
		}
	});
});
