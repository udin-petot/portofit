// @vitest-environment happy-dom

import type { Application } from "@/features/applications/types";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { ORPCError } from "@orpc/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Dialog } from "@reactive-resume/ui/components/dialog";
import { toast } from "@reactive-resume/ui/components/toast";
import { NewDocumentDialog } from "./new-document-dialog";
import { applicationsListQueryKey } from "@/features/applications/queries";
import { orpc } from "@/libs/orpc/client";

const copyForJob = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: vi.fn() } }));
// Only the copy request is replaced; the rest of the client (query keys) stays real.
vi.mock("@/libs/orpc/client", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/libs/orpc/client")>();
	const documents = new Proxy(actual.orpc.documents, {
		get: (target, key) =>
			key === "copyForJob"
				? { mutationOptions: () => ({ mutationFn: copyForJob }) }
				: (Reflect.get(target, key) as unknown),
	});
	const orpc = new Proxy(actual.orpc, {
		get: (target, key) => (key === "documents" ? documents : (Reflect.get(target, key) as unknown)),
	});
	return { ...actual, orpc };
});

afterEach(() => {
	cleanup();
	copyForJob.mockReset();
	vi.mocked(toast.add).mockClear();
});

it("explains a missing source resume and offers import or creation when copying directly from an application", () => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	const queryClient = new QueryClient({
		defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData(orpc.documents.list.queryKey({ input: { trashed: false } }), []);
	queryClient.setQueryData(orpc.aiProviders.list.queryKey(), []);
	queryClient.setQueryData(applicationsListQueryKey(), [
		{ id: "application-1", company: "ABOUT YOU", status: "saved" } as Application,
	]);

	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={queryClient}>
				<Dialog open>
					<NewDocumentDialog data={{ step: "copy", applicationId: "application-1" }} />
				</Dialog>
			</QueryClientProvider>
		</I18nProvider>,
	);

	expect(screen.getByText(/You don't have a resume to copy yet/)).toBeVisible();
	expect(screen.getByRole("button", { name: "Create and open" })).toBeDisabled();
	fireEvent.click(screen.getByRole("button", { name: "Import or create a resume" }));
	expect(screen.getByRole("heading", { name: "New document" })).toBeVisible();
	expect(screen.getByRole("button", { name: /^Import a resume/ })).toBeEnabled();
	expect(screen.getByRole("button", { name: /^Start blank/ })).toBeEnabled();

	fireEvent.click(screen.getByRole("button", { name: /^Copy a resume for a job/ }));
	expect(screen.getByRole("button", { name: "ABOUT YOU" })).toHaveAttribute("aria-pressed", "true");
});

function renderCopy() {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	const queryClient = new QueryClient({
		defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData(orpc.documents.list.queryKey({ input: { trashed: false } }), [
		{
			id: "resume-1",
			type: "resume",
			name: "Rina Putri",
			tags: [],
			isLocked: false,
			isPublic: false,
			slug: null,
			trashedAt: null,
			createdAt: new Date(),
			updatedAt: new Date(),
			application: null,
		},
	]);
	queryClient.setQueryData(orpc.aiProviders.list.queryKey(), []);
	queryClient.setQueryData(applicationsListQueryKey(), [
		{ id: "application-1", company: "ABOUT YOU", status: "saved" } as Application,
	]);

	render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={queryClient}>
				<Dialog open>
					<NewDocumentDialog data={{ step: "copy", applicationId: "application-1" }} />
				</Dialog>
			</QueryClientProvider>
		</I18nProvider>,
	);
}

const descriptions = () => vi.mocked(toast.add).mock.calls.map(([options]) => String(options.description));

// Copying a resume is never paid (`documents.copyForJob` charges nothing), and the global credit dialog already speaks
// for any CREDIT_REQUIRED answer: the dialog must never add its own message that copying costs a credit.
it("never says copying a resume costs a credit", async () => {
	copyForJob.mockRejectedValue(
		new ORPCError("FORBIDDEN", { message: "Kredit habis.", data: { code: "CREDIT_REQUIRED", kind: "application" } }),
	);
	renderCopy();

	fireEvent.click(screen.getByRole("button", { name: "Create and open" }));

	await waitFor(() => expect(copyForJob).toHaveBeenCalledTimes(1));
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(descriptions().filter((text) => /credit/i.test(text))).toEqual([]);
});

it("still says when copying fails", async () => {
	copyForJob.mockRejectedValue(new Error("network down"));
	renderCopy();

	fireEvent.click(screen.getByRole("button", { name: "Create and open" }));

	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ type: "error", description: "network down" })),
	);
});
