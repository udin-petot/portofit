// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PrepareBar } from "./prepare-bar";
import { getLocaleMessages } from "@/libs/locale";

const navigate = vi.fn();
const openDialog = vi.fn();

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/dialogs/store", () => ({
	useDialogStore: (select: (state: { openDialog: typeof openDialog }) => unknown) => select({ openDialog }),
}));
vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		billing: {
			balances: { queryOptions: () => ({ queryKey: ["balances"], queryFn: async () => ({ application: 2 }) }) },
		},
		applications: { ai: { prepare: { mutationOptions: () => ({ mutationFn: vi.fn() }) } } },
	},
}));

beforeEach(async () => {
	navigate.mockClear();
	openDialog.mockClear();
	i18n.loadAndActivate(await getLocaleMessages("en-US"));
});
afterEach(cleanup);

function renderBar(application: { resumeId: string | null; jobDescription: string | null }) {
	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={new QueryClient()}>
				<PrepareBar application={{ id: "app-1", ...application }} />
			</QueryClientProvider>
		</I18nProvider>,
	);
}

it("shows what one credit buys even before the resume and posting are there", () => {
	renderBar({ resumeId: null, jobDescription: null });

	expect(screen.getByText(/One credit: a tailored resume, a cover letter, and a match score/)).toBeVisible();
	expect(screen.getByText("Still needed:")).toBeVisible();
	expect(screen.queryByRole("button", { name: /Prepare this application/ })).not.toBeInTheDocument();
});

it("links a resume through the new-document copy step for this application", () => {
	renderBar({ resumeId: null, jobDescription: "Posting" });

	fireEvent.click(screen.getByRole("button", { name: /Link a resume/ }));

	expect(openDialog).toHaveBeenCalledWith("document.new", { step: "copy", applicationId: "app-1" });
	expect(screen.queryByRole("button", { name: /Add the job posting/ })).not.toBeInTheDocument();
});

it("sends the user to the Apply tab to add a missing posting", () => {
	renderBar({ resumeId: "resume-1", jobDescription: null });

	fireEvent.click(screen.getByRole("button", { name: /Add the job posting/ }));

	expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ params: { applicationId: "app-1", tab: "apply" } }));
	expect(screen.queryByRole("button", { name: /Link a resume/ })).not.toBeInTheDocument();
});

it("offers Prepare once both are there", () => {
	renderBar({ resumeId: "resume-1", jobDescription: "Posting" });

	expect(screen.getByRole("button", { name: /Prepare this application/ })).toBeVisible();
	expect(screen.queryByText("Still needed:")).not.toBeInTheDocument();
});
