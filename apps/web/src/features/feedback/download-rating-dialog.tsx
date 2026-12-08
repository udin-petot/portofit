import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useEffect, useRef, useState } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@reactive-resume/ui/components/dialog";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Label } from "@reactive-resume/ui/components/label";
import { Textarea } from "@reactive-resume/ui/components/textarea";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { isSnoozed, RESUME_DOWNLOADED_EVENT, snooze } from "./download-prompt";
import { client } from "@/libs/orpc/client";

const STARS = [1, 2, 3, 4, 5] as const;
const MESSAGE_MAX = 2000;

function ratingLabel(rating: number) {
	switch (rating) {
		case 1:
			return t`Not helpful`;
		case 2:
			return t`Slightly helpful`;
		case 3:
			return t`Somewhat helpful`;
		case 4:
			return t`Helpful`;
		default:
			return t`Very helpful`;
	}
}

type DownloadRatingPromptProps = {
	/** Wait after the download so the browser's own download notice shows first. */
	delayMs?: number;
};

/**
 * Asks once for 1–5 stars after the owner downloads their resume. It stays closed for good once the account has
 * rated, and for 30 days in this browser after "Not now".
 */
export function DownloadRatingPrompt({ delayMs = 1000 }: DownloadRatingPromptProps) {
	const [open, setOpen] = useState(false);
	const [rating, setRating] = useState<number | null>(null);
	const [message, setMessage] = useState("");
	const [sending, setSending] = useState(false);
	// Once rated (here or before), no later download asks again or even checks.
	const done = useRef(false);
	const checking = useRef(false);

	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const onDownloaded = () => {
			if (done.current || checking.current || isSnoozed(Date.now())) return;
			clearTimeout(timer);
			timer = setTimeout(async () => {
				checking.current = true;
				try {
					const { ratedDownload } = await client.feedback.status();
					if (ratedDownload) done.current = true;
					else setOpen(true);
				} catch {
					// No answer means no question: the download already worked.
				} finally {
					checking.current = false;
				}
			}, delayMs);
		};
		window.addEventListener(RESUME_DOWNLOADED_EVENT, onDownloaded);
		return () => {
			clearTimeout(timer);
			window.removeEventListener(RESUME_DOWNLOADED_EVENT, onDownloaded);
		};
	}, [delayMs]);

	const dismiss = () => {
		snooze(Date.now());
		setOpen(false);
	};

	const send = async () => {
		if (!rating || sending) return;
		setSending(true);
		try {
			const comment = message.trim();
			await client.feedback.submit({
				source: "download",
				rating,
				...(comment ? { message: comment } : {}),
				page: window.location.pathname,
			});
			done.current = true;
			setOpen(false);
			toast.add({ description: t`Thanks, your feedback is in.` });
		} catch {
			toast.add({ type: "error", description: t`Could not send your feedback. Please try again.` });
		} finally {
			setSending(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next && !done.current) dismiss();
				else setOpen(next);
			}}
		>
			<DialogContent closeLabel={t`Close`}>
				<DialogHeader>
					<DialogTitle>
						<Trans>Your resume is saved</Trans>
					</DialogTitle>
					<DialogDescription>
						<Trans>How much did PortoFit help you make this resume?</Trans>
					</DialogDescription>
				</DialogHeader>

				<form
					className="grid gap-4"
					onSubmit={(event) => {
						event.preventDefault();
						void send();
					}}
				>
					<fieldset className="grid gap-1">
						<legend className="sr-only">
							<Trans>Rating from 1 to 5</Trans>
						</legend>
						<div className="flex gap-1">
							{STARS.map((value) => (
								<label
									key={value}
									className="grid size-11 cursor-pointer place-items-center rounded-md transition-colors duration-quick hover:bg-hover has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent"
								>
									<input
										type="radio"
										name="download-rating"
										value={value}
										checked={rating === value}
										onChange={() => setRating(value)}
										aria-label={t`${value} of 5`}
										className="sr-only"
									/>
									{/* Picked stars are filled, the rest outlined: the shape tells them apart, not the colour alone. */}
									<Icon
										name="star"
										filled={rating !== null && value <= rating}
										size={28}
										className={cn(rating !== null && value <= rating ? "text-warn" : "text-ink-3")}
									/>
								</label>
							))}
						</div>
						<p aria-live="polite" className="text-[13px] leading-5 text-ink-2">
							{rating ? t`${rating} of 5 · ${ratingLabel(rating)}` : t`Pick 1 to 5 stars`}
						</p>
					</fieldset>

					<div className="grid gap-1.5">
						<Label htmlFor="download-rating-comment">
							<Trans>What should we fix?</Trans>
							<span className="font-normal text-ink-3">
								<Trans>(optional)</Trans>
							</span>
						</Label>
						<Textarea
							id="download-rating-comment"
							value={message}
							maxLength={MESSAGE_MAX}
							onChange={(event) => setMessage(event.target.value)}
							placeholder={t`For example: more templates, hard to reorder sections…`}
							className="min-h-22"
						/>
					</div>

					<DialogFooter>
						<Button type="button" variant="ghost" onClick={dismiss} className="max-sm:h-11">
							<Trans>Not now</Trans>
						</Button>
						<Button type="submit" disabled={!rating} aria-busy={sending} className="max-sm:h-11">
							<Trans>Send</Trans>
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
