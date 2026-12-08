// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FeedbackView } from "./feedback-view";

const mocks = vi.hoisted(() => ({ list: vi.fn(), markRead: vi.fn() }));
vi.mock("@/libs/orpc/client", () => ({
	orpc: {
		feedback: {
			key: () => ["feedback"],
			adminList: {
				queryOptions: ({ input }: { input: unknown }) => ({
					queryKey: ["feedback", "adminList", input],
					queryFn: () => mocks.list(input),
				}),
			},
			adminMarkRead: { mutationOptions: () => ({ mutationFn: mocks.markRead }) },
		},
	},
}));
vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: vi.fn() } }));

const item = (overrides: Record<string, unknown>) => ({
	id: "f1",
	source: "download",
	category: null,
	rating: 4,
	message: "Pilihan template masih sedikit.",
	page: "/builder/abc",
	createdAt: new Date("2026-12-08T07:05:00Z"),
	readAt: null,
	user: { name: "Dimas P.", email: "dimas@contoh.id" },
	...overrides,
});

function renderView() {
	return render(
		<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
			<FeedbackView />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("FeedbackView", () => {
	it("shows the star average, each star's count and every item with its sender", async () => {
		mocks.list.mockResolvedValue({
			items: [
				item({}),
				item({
					id: "f2",
					source: "bantuan",
					category: "masalah",
					rating: null,
					message: "Tombol download ketutup.",
					user: { name: "Rina A.", email: "rina@contoh.id" },
				}),
			],
			unread: 2,
			ratings: { count: 18, average: 4.1, distribution: [1, 1, 3, 5, 8] },
		});
		renderView();

		expect(await screen.findByText("4,1")).toBeTruthy();
		expect(screen.getByText("dari 18 rating")).toBeTruthy();
		expect(screen.getAllByText("Tombol download ketutup.").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Ada masalah").length).toBeGreaterThan(0);
		expect(screen.getAllByLabelText("4 dari 5 bintang").length).toBeGreaterThan(0);
		expect(screen.getAllByText("rina@contoh.id").length).toBeGreaterThan(0);
	});

	it("asks the server for unread items only when that filter is on", async () => {
		mocks.list.mockResolvedValue({
			items: [],
			unread: 0,
			ratings: { count: 0, average: null, distribution: [0, 0, 0, 0, 0] },
		});
		renderView();
		await screen.findByText("Belum ada masukan");
		fireEvent.click(screen.getByRole("radio", { name: "Belum dibaca" }));
		await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith({ unread: true }));
	});

	it("marks one item read", async () => {
		mocks.list.mockResolvedValue({
			items: [item({})],
			unread: 1,
			ratings: { count: 1, average: 4, distribution: [0, 0, 0, 1, 0] },
		});
		mocks.markRead.mockResolvedValue({ ok: true });
		renderView();
		const list = await screen.findByRole("list", { name: "Daftar masukan" });
		fireEvent.click(within(list).getByRole("button", { name: "Tandai dibaca" }));
		await waitFor(() => expect(mocks.markRead).toHaveBeenCalledWith({ id: "f1" }, expect.anything()));
	});
});
