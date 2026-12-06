// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { ORPCError } from "@orpc/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "@reactive-resume/ui/components/toast";
import { PrepareBar } from "./prepare-bar";
import { getLocaleMessages } from "@/libs/locale";

const navigate = vi.fn();
const openDialog = vi.fn();
const prepare = vi.fn();

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/dialogs/store", () => ({
	useDialogStore: (select: (state: { openDialog: typeof openDialog }) => unknown) => select({ openDialog }),
}));
vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		billing: {
			balances: { queryOptions: () => ({ queryKey: ["balances"], queryFn: async () => ({ application: 2 }) }) },
		},
		applications: { ai: { prepare: { mutationOptions: () => ({ mutationFn: prepare }) } } },
	},
}));

beforeEach(async () => {
	navigate.mockClear();
	openDialog.mockClear();
	prepare.mockReset();
	vi.mocked(toast.add).mockClear();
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

it("leaves a missing posting to the workspace's own notice instead of repeating it", () => {
	renderBar({ resumeId: "resume-1", jobDescription: null });

	expect(screen.queryByRole("button", { name: /Add the job posting/ })).not.toBeInTheDocument();
	expect(screen.queryByText("Still needed:")).not.toBeInTheDocument();
	expect(screen.queryByRole("button", { name: /Prepare this application/ })).not.toBeInTheDocument();
	expect(screen.queryByRole("button", { name: /Link a resume/ })).not.toBeInTheDocument();
});

it("offers Prepare once both are there", () => {
	renderBar({ resumeId: "resume-1", jobDescription: "Posting" });

	expect(screen.getByRole("button", { name: /Prepare this application/ })).toBeVisible();
	expect(screen.queryByText("Still needed:")).not.toBeInTheDocument();
});

it("asks for a credit without an error when the account has none, as a new account never had one", async () => {
	i18n.loadAndActivate(await getLocaleMessages("id-ID"));
	prepare.mockRejectedValue(new ORPCError("FORBIDDEN", { data: { code: "CREDIT_REQUIRED" } }));
	renderBar({ resumeId: "resume-1", jobDescription: "Posting" });

	fireEvent.click(screen.getByRole("button", { name: /Siapkan/ }));

	await vi.waitFor(() => expect(toast.add).toHaveBeenCalled());
	const shown = vi.mocked(toast.add).mock.calls[0]?.[0];
	expect(shown?.type).toBeUndefined();
	expect(shown?.description).toBe(
		"Paket ini butuh 1 kredit lamaran: resume dan surat lamaran yang disesuaikan, plus skor kecocokan.",
	);
	expect(String(shown?.description)).not.toMatch(/habis/);
});
