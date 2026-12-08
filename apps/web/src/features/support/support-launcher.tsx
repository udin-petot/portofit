import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { lazy, Suspense, useEffect, useState } from "react";
import { Icon } from "@reactive-resume/ui/components/icon";

// The chat, its FAQ bank and the Markdown renderer are only needed once the panel is open; the launcher
// button itself is a few hundred bytes. Keeping the panel lazy takes ~50 kB off every dashboard load.
const SupportChat = lazy(() => import("./chat-panel").then((module) => ({ default: module.SupportChat })));
const FeedbackForm = lazy(() =>
	import("@/features/feedback/feedback-form").then((module) => ({ default: module.FeedbackForm })),
);

/** Chat bantuan menempel di pojok kanan bawah semua halaman dasbor. */
export function SupportLauncher() {
	const [open, setOpen] = useState(() => typeof window !== "undefined" && window.location.hash === "#bantuan");
	const [view, setView] = useState<"chat" | "feedback">("chat");

	// Closing the panel drops an unsent form; the next open starts at the chat.
	const setPanel = (next: boolean) => {
		setOpen(next);
		if (!next) setView("chat");
	};

	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setOpen(false);
				setView("chat");
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open]);

	return (
		<>
			{open ? (
				<section
					id="support-panel"
					role="dialog"
					aria-labelledby="support-title"
					className="fixed end-4 bottom-20 z-50 flex h-[560px] max-h-[calc(100svh-7rem)] w-[400px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-e3 transition-[opacity,translate] duration-standard ease-enter starting:translate-y-2 starting:opacity-0"
				>
					<header
						className={
							view === "feedback"
								? "flex h-[52px] shrink-0 items-center gap-2 border-b border-line ps-2 pe-2"
								: "flex h-[52px] shrink-0 items-center gap-2 border-b border-line ps-4 pe-2"
						}
					>
						{view === "feedback" ? (
							<button
								type="button"
								onClick={() => setView("chat")}
								aria-label={t`Back to chat`}
								className="touch-target relative grid size-8 shrink-0 place-items-center rounded-md text-ink-3 transition-colors duration-quick hover:bg-hover hover:text-ink"
							>
								<Icon name="arrow-left" size={18} />
							</button>
						) : null}
						<div className="min-w-0 flex-1">
							<h2 id="support-title" className="text-sm font-semibold text-ink">
								{view === "feedback" ? <Trans>Send feedback</Trans> : <Trans>Help</Trans>}
							</h2>
							<p className="truncate text-xs text-ink-3">
								{view === "feedback" ? (
									<Trans>Read by the people who build PortoFit</Trans>
								) : (
									"Dijawab otomatis, bisa dilanjutkan ke admin"
								)}
							</p>
						</div>
						<button
							type="button"
							onClick={() => setPanel(false)}
							aria-label="Tutup bantuan"
							className="grid size-8 shrink-0 place-items-center rounded-md text-ink-3 transition-colors duration-quick hover:bg-hover hover:text-ink"
						>
							<Icon name="x-circle" size={18} />
						</button>
					</header>
					{view === "chat" ? (
						<div className="shrink-0 border-b border-line px-4 py-2.5">
							<button
								type="button"
								onClick={() => setView("feedback")}
								className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-line bg-raised px-3 text-start text-[13px] text-ink-2 transition-colors duration-quick hover:bg-hover"
							>
								<Icon name="chat-centered-text" size={18} />
								<span className="min-w-0 flex-1 truncate font-medium text-ink" aria-hidden="true">
									<Trans>Have a suggestion or a problem?</Trans>
								</span>
								<span className="shrink-0 font-semibold text-accent-text">
									<Trans>Send feedback</Trans>
								</span>
							</button>
						</div>
					) : null}
					<div className="min-h-0 flex-1">
						<Suspense fallback={null}>
							{view === "feedback" ? <FeedbackForm onDone={() => setView("chat")} /> : <SupportChat />}
						</Suspense>
					</div>
				</section>
			) : null}

			<button
				type="button"
				onClick={() => setPanel(!open)}
				aria-expanded={open}
				aria-controls="support-panel"
				className={
					open
						? "fixed end-4 bottom-5 z-50 hidden h-11 items-center gap-2 rounded-full border border-line-2 bg-raised px-4 text-sm font-medium text-ink shadow-e2 transition-[background-color,scale] duration-quick ease-enter hover:bg-hover active:scale-[0.97] sm:flex"
						: "fixed end-4 bottom-5 z-50 flex h-11 items-center gap-2 rounded-full border border-line-2 bg-raised px-4 text-sm font-medium text-ink shadow-e2 transition-[background-color,scale] duration-quick ease-enter hover:bg-hover active:scale-[0.97] max-sm:bottom-[76px] max-sm:w-11 max-sm:justify-center max-sm:px-0"
				}
			>
				<Icon name="chat-text" size={18} />
				{/* On a phone the button is a 44 px circle, so it covers as little of the page as it floats over; the
				    label stays for screen readers. */}
				<span data-slot="support-label" className="max-sm:sr-only">
					<Trans>Help</Trans>
				</span>
			</button>
		</>
	);
}
