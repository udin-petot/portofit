import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useState } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import { Label } from "@reactive-resume/ui/components/label";
import { Textarea } from "@reactive-resume/ui/components/textarea";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { client } from "@/libs/orpc/client";

const MESSAGE_MAX = 2000;

type Category = "saran" | "masalah" | "lainnya";

function categoryLabel(category: Category) {
	if (category === "saran") return t`Suggestion`;
	if (category === "masalah") return t`Something's wrong`;
	return t`Other`;
}

const CATEGORIES: Category[] = ["saran", "masalah", "lainnya"];

type FeedbackFormProps = {
	/** Called once the feedback is stored; the help panel goes back to the chat. */
	onDone: () => void;
};

/** A suggestion or a problem, sent from the help panel. Only the page's path goes with it, not the resume. */
export function FeedbackForm({ onDone }: FeedbackFormProps) {
	const [category, setCategory] = useState<Category>("saran");
	const [message, setMessage] = useState("");
	const [sending, setSending] = useState(false);
	const [failed, setFailed] = useState(false);
	const canSend = message.trim().length > 0 && !sending;

	const send = async () => {
		const text = message.trim();
		if (!text || sending) return;
		setSending(true);
		setFailed(false);
		try {
			await client.feedback.submit({ source: "bantuan", category, message: text, page: window.location.pathname });
			toast.add({ description: t`Thanks, your feedback is in.` });
			onDone();
		} catch {
			setFailed(true);
		} finally {
			setSending(false);
		}
	};

	return (
		<form
			className="flex h-full min-h-0 flex-col"
			onSubmit={(event) => {
				event.preventDefault();
				void send();
			}}
		>
			<div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
				<fieldset className="grid gap-1.5">
					<legend className="mb-1.5 text-xs leading-4 font-medium text-ink-2">
						<Trans>Kind</Trans>
					</legend>
					<div className="flex flex-wrap gap-1.5">
						{CATEGORIES.map((value) => (
							<label
								key={value}
								className={cn(
									"inline-flex h-9 cursor-pointer items-center rounded-full border px-3 text-[13px] font-medium transition-colors duration-quick has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent pointer-coarse:h-11",
									category === value
										? "border-accent bg-accent-soft text-accent-text"
										: "border-line-2 bg-raised text-ink-2 hover:bg-hover",
								)}
							>
								<input
									type="radio"
									name="feedback-category"
									value={value}
									checked={category === value}
									onChange={() => setCategory(value)}
									className="sr-only"
								/>
								{categoryLabel(value)}
							</label>
						))}
					</div>
				</fieldset>

				<div className="grid gap-1.5">
					<Label htmlFor="feedback-message">
						<Trans>Your feedback</Trans>
					</Label>
					<Textarea
						id="feedback-message"
						value={message}
						maxLength={MESSAGE_MAX}
						onChange={(event) => setMessage(event.target.value)}
						placeholder={t`Tell us what happened or what you'd like added.`}
						className="min-h-40"
					/>
					<p className="text-xs leading-4 text-ink-3">
						<Trans>The page you're on is sent along so the problem is easy to check. Your resume is not.</Trans>
					</p>
				</div>

				{failed ? (
					<p role="alert" className="rounded-lg border border-line px-3 py-2 text-xs leading-5 text-ink-2">
						<Trans>Could not send your feedback. Your text is still here, try again.</Trans>
					</p>
				) : null}
			</div>

			<div className="flex shrink-0 items-center gap-3 border-t border-line px-4 py-3">
				<span className="text-xs text-ink-3 tabular-nums">
					{message.length} / {MESSAGE_MAX}
				</span>
				<Button type="submit" disabled={!canSend} aria-busy={sending} className="ms-auto pointer-coarse:h-11">
					<Trans>Send</Trans>
				</Button>
			</div>
		</form>
	);
}
