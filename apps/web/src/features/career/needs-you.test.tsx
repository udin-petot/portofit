// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NeedsYou } from "./today";

const api = vi.hoisted(() => ({ notifications: [] as unknown[], push: vi.fn() }));

vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		career: {
			notifications: {
				queryKey: () => ["notifications"],
				queryOptions: () => ({ queryKey: ["notifications"], queryFn: async () => api.notifications, retry: false }),
			},
			markNotificationRead: { mutationOptions: () => ({ mutationFn: vi.fn() }) },
		},
	},
}));
vi.mock("@/features/applications/queries", () => ({
	applicationsListQueryOptions: () => ({ queryKey: ["applications"], queryFn: async () => [] }),
}));
vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ history: { push: api.push } }),
	useRouteContext: () => ({ session: { user: { timezone: "UTC" } } }),
	Link: ({ children }: { children: ReactNode }) => <a href="#test-link">{children}</a>,
}));

const notification = (id: string, type: string, readAt: Date | null = null) => ({
	id,
	applicationId: null,
	notice: { type },
	title: `Notice ${id}`,
	body: "Body",
	url: type === "opportunities" ? null : "/dashboard/applications/app-1",
	createdAt: new Date("2026-10-08T09:00:00Z"),
	readAt,
});

function renderNeedsYou(props: { hideWhenEmpty?: boolean; onReview?: () => void } = {}) {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<I18nProvider i18n={i18n}>
			<QueryClientProvider client={queryClient}>
				<NeedsYou now={new Date("2026-10-08T12:00:00Z")} onReview={props.onReview ?? vi.fn()} {...props} />
			</QueryClientProvider>
		</I18nProvider>,
	);
}

beforeEach(() => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
	api.notifications = [];
	api.push.mockReset();
});
afterEach(cleanup);

it("stays out of Applications while nothing needs action", async () => {
	api.notifications = [notification("read-1", "followup", new Date("2026-10-08T10:00:00Z"))];
	const view = renderNeedsYou({ hideWhenEmpty: true });

	// Let the queries settle, then check that neither the section nor its empty card rendered.
	await new Promise((resolve) => setTimeout(resolve, 20));
	expect(view.container).toBeEmptyDOMElement();
	expect(screen.queryByText("Nothing needs you right now")).not.toBeInTheDocument();
});

it("keeps the empty card where the section is always shown", async () => {
	renderNeedsYou();

	expect(await screen.findByText("Nothing needs you right now")).toBeVisible();
});

it("lists unread notices above the applications and sends found roles to the Roles view", async () => {
	api.notifications = [notification("roles-1", "opportunities"), notification("followup-1", "followup")];
	const onReview = vi.fn();
	renderNeedsYou({ hideWhenEmpty: true, onReview });

	expect(await screen.findByRole("heading", { name: "Needs action" })).toBeVisible();
	fireEvent.click(screen.getByRole("button", { name: "Review" }));
	expect(onReview).toHaveBeenCalledOnce();

	fireEvent.click(screen.getByRole("button", { name: "Review draft" }));
	expect(api.push).toHaveBeenCalledWith("/dashboard/applications/app-1");
});
