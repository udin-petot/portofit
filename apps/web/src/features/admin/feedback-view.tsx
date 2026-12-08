import type { RouterOutput } from "@/libs/orpc/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { SegmentedControl, SegmentedControlItem } from "@reactive-resume/ui/components/segmented-control";
import { Skeleton } from "@reactive-resume/ui/components/skeleton";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { orpc } from "@/libs/orpc/client";

type Item = RouterOutput["feedback"]["adminList"]["items"][number];
type Filter = "semua" | "belum" | "download" | "bantuan";

const FILTERS: Array<{ key: Filter; label: string }> = [
	{ key: "semua", label: "Semua" },
	{ key: "belum", label: "Belum dibaca" },
	{ key: "download", label: "Setelah download" },
	{ key: "bantuan", label: "Dari bantuan" },
];

const CATEGORY_LABEL: Record<string, string> = { saran: "Saran", masalah: "Ada masalah", lainnya: "Lainnya" };
const CATEGORY_TONE: Record<string, string> = {
	saran: "bg-accent-soft text-accent-text",
	masalah: "bg-danger-soft text-danger-text",
	lainnya: "bg-sunken text-ink-2",
};

const stamp = new Intl.DateTimeFormat("id-ID", {
	day: "numeric",
	month: "short",
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "Asia/Jakarta",
});
const decimal = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function inputFor(filter: Filter) {
	if (filter === "belum") return { unread: true };
	if (filter === "download" || filter === "bantuan") return { source: filter };
	return {};
}

function Stars({ rating }: { rating: number }) {
	return (
		<span role="img" aria-label={`${rating} dari 5 bintang`} className="text-sm tracking-[1px] whitespace-nowrap">
			<span className="text-warn">{"★".repeat(rating)}</span>
			<span className="text-line-2">{"★".repeat(5 - rating)}</span>
		</span>
	);
}

function Kind({ item }: { item: Item }) {
	if (item.source === "download" && item.rating !== null) return <Stars rating={item.rating} />;
	const category = item.category ?? "lainnya";
	return (
		<span
			className={cn(
				"inline-flex h-[22px] items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
				CATEGORY_TONE[category],
			)}
		>
			{CATEGORY_LABEL[category] ?? category}
		</span>
	);
}

/** Feedback from signed-in users: star ratings after a resume download and messages from the help panel. */
export function FeedbackView() {
	const queryClient = useQueryClient();
	const [filter, setFilter] = useState<Filter>("semua");
	const list = useQuery(orpc.feedback.adminList.queryOptions({ input: inputFor(filter) }));
	const markRead = useMutation(orpc.feedback.adminMarkRead.mutationOptions());

	const ratings = list.data?.ratings;
	const items = list.data?.items ?? [];
	const most = Math.max(1, ...(ratings?.distribution ?? [0]));

	const read = async (id: string) => {
		try {
			await markRead.mutateAsync({ id });
			await queryClient.invalidateQueries({ queryKey: orpc.feedback.key() });
		} catch {
			toast.add({ type: "error", description: "Belum bisa ditandai. Coba lagi." });
		}
	};

	return (
		<div className="grid gap-4">
			<div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
				<section className="rounded-xl border border-line bg-surface p-4">
					<p className="text-xs text-ink-3">Rata-rata setelah download</p>
					{list.isLoading ? (
						<Skeleton className="mt-2 h-10 w-20" />
					) : (
						<p className="mt-1 font-display text-4xl leading-10 font-medium text-ink tabular-nums">
							{ratings?.average === null || ratings?.average === undefined ? "–" : decimal.format(ratings.average)}
						</p>
					)}
					<p className="mt-1 text-xs text-ink-3">dari {ratings?.count ?? 0} rating</p>
				</section>

				<section
					className="grid content-center gap-1.5 rounded-xl border border-line bg-surface p-4"
					aria-label="Sebaran bintang"
				>
					{[5, 4, 3, 2, 1].map((star) => {
						const value = ratings?.distribution[star - 1] ?? 0;
						return (
							<div
								key={star}
								className="grid grid-cols-[32px_minmax(0,1fr)_32px] items-center gap-2 text-xs text-ink-2"
							>
								<span>{star} ★</span>
								<span className="h-2 overflow-hidden rounded-full bg-sunken">
									<span className="block h-full rounded-full bg-warn" style={{ width: `${(value / most) * 100}%` }} />
								</span>
								<span className="text-end tabular-nums">{value}</span>
							</div>
						);
					})}
				</section>
			</div>

			<section className="overflow-hidden rounded-xl border border-line bg-surface">
				<div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3">
					<div className="min-w-0">
						<h2 className="text-sm font-semibold text-ink">Masukan terbaru</h2>
						<p className="mt-0.5 text-xs text-ink-3">
							{list.data?.unread ? `${list.data.unread} belum dibaca. ` : ""}Hanya alamat halaman yang ikut, bukan isi
							CV.
						</p>
					</div>
					<SegmentedControl
						value={filter}
						onValueChange={(value) => setFilter(value as Filter)}
						aria-label="Saring masukan"
						className="max-w-full [scrollbar-width:none] overflow-x-auto"
					>
						{/* Four labels don't fit 390 px side by side: each keeps its width and the track scrolls. */}
						{FILTERS.map((item) => (
							<SegmentedControlItem key={item.key} value={item.key} className="flex-none px-2.5 text-xs">
								{item.label}
							</SegmentedControlItem>
						))}
					</SegmentedControl>
				</div>

				{list.isLoading ? (
					<div className="grid gap-2 p-4">
						<Skeleton className="h-10 w-full" />
						<Skeleton className="h-10 w-full" />
					</div>
				) : items.length === 0 ? (
					<div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
						<Icon name="chat-centered-text" size={22} className="text-ink-3" />
						<p className="text-sm font-medium text-ink">Belum ada masukan</p>
						<p className="max-w-sm text-xs text-ink-3">
							Rating setelah download CV dan pesan dari panel Bantuan muncul di sini.
						</p>
					</div>
				) : (
					<ol aria-label="Daftar masukan" className="divide-y divide-line">
						{items.map((item) => (
							<li
								key={item.id}
								className={cn(
									"grid gap-2 px-4 py-3 lg:grid-cols-[112px_168px_120px_minmax(0,1fr)_auto] lg:items-start lg:gap-4",
									!item.readAt && "shadow-[inset_3px_0_0_var(--color-accent)]",
								)}
							>
								<span className="text-xs text-ink-3 tabular-nums lg:pt-0.5">{stamp.format(item.createdAt)}</span>
								<span className="min-w-0 text-[13px] leading-5">
									<span className="block truncate font-medium text-ink">{item.user?.name ?? "Akun terhapus"}</span>
									{item.user ? <span className="block truncate text-xs text-ink-3">{item.user.email}</span> : null}
								</span>
								<span className="lg:pt-0.5">
									<Kind item={item} />
								</span>
								<span className="min-w-0 text-[13px] leading-5">
									<span className={cn("block whitespace-pre-wrap", item.message ? "text-ink" : "text-ink-3")}>
										{item.message ?? "Tanpa komentar"}
									</span>
									{item.page ? (
										<span className="mt-0.5 block truncate font-mono text-xs text-ink-3">{item.page}</span>
									) : null}
								</span>
								<span className="lg:text-end">
									{item.readAt ? (
										<span className="text-xs text-ink-3">Dibaca</span>
									) : (
										<Button
											size="sm"
											variant="secondary"
											loading={markRead.isPending && markRead.variables?.id === item.id}
											onClick={() => void read(item.id)}
											className="pointer-coarse:h-11"
										>
											Tandai dibaca
										</Button>
									)}
								</span>
							</li>
						))}
					</ol>
				)}
			</section>
		</div>
	);
}
