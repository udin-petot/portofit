import type { Application } from "../types";
import type { InterviewTimelineEntry } from "@reactive-resume/schema/applications/data";
import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Plural, Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useId, useState } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@reactive-resume/ui/components/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@reactive-resume/ui/components/dropdown-menu";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Input } from "@reactive-resume/ui/components/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@reactive-resume/ui/components/sheet";
import { toast } from "@reactive-resume/ui/components/toast";
import { useBreakpoint } from "@reactive-resume/ui/hooks/use-breakpoint";
import { cn } from "@reactive-resume/utils/style";
import { daysInStage } from "../next-step";
import { getClosedReasonLabel, getNextStage, getStageColor, getStageLabel, PIPELINE } from "../stages";
import { useApplicationActions, useInvalidateApplications } from "../use-application-actions";
import { ApplicationNotes } from "./application-notes";
import { Activity } from "./detail/activity";
import { CloseDialog } from "./detail/close-dialog";
import { Contacts } from "./detail/contacts";
import { NextStepCard } from "./detail/next-step-card";
import { SentDocuments } from "./detail/sent-documents";
import { InterviewDialog } from "./interview-dialog";
import { useClosingValue } from "@/hooks/use-closing-value";
import { useConfirm } from "@/hooks/use-confirm";
import { getOrpcErrorMessage } from "@/libs/error-message";
import { isImeComposing } from "@/libs/keyboard";
import { orpc } from "@/libs/orpc/client";

type DetailSheetProps = {
	application: Application | null;
	onOpenChange: (open: boolean) => void;
	onEditDetails: (application: Application) => void;
};

/**
 * One application, 480px from the right (full screen on phones): the stage stepper with Move to next, the next
 * step, what was sent, the key facts, notes and activity. Close application… (it takes a reason) and Delete are in ⋯.
 */
export function ApplicationDetailSheet({ application, onOpenChange, onEditDetails }: DetailSheetProps) {
	const phone = useBreakpoint() === "mobile";
	// Closing keeps the last application on screen until the sheet has slid away.
	const [shown, onOpenChangeComplete] = useClosingValue(application);
	const { data } = useQuery({
		...orpc.applications.getById.queryOptions({ input: { id: shown?.id ?? "" } }),
		// Fetch only while open; while closing, the cached copy keeps showing.
		enabled: Boolean(application),
		...(shown ? { placeholderData: shown } : {}),
	});
	const current = data ?? shown;

	return (
		<Sheet open={Boolean(application)} onOpenChange={onOpenChange} onOpenChangeComplete={onOpenChangeComplete}>
			<SheetContent
				side={phone ? "bottom" : "right"}
				closeLabel={t`Close`}
				className={cn("gap-0", phone ? "h-svh" : "data-[side=right]:sm:max-w-[480px]")}
			>
				{current && (
					<Detail
						key={current.id}
						application={current}
						onEditDetails={onEditDetails}
						onDeleted={() => onOpenChange(false)}
					/>
				)}
			</SheetContent>
		</Sheet>
	);
}

type DetailProps = {
	application: Application;
	onEditDetails: (application: Application) => void;
	onDeleted: () => void;
};

function Detail({ application, onEditDetails, onDeleted }: DetailProps) {
	const { i18n } = useLingui();
	const confirm = useConfirm();
	const { moveTo, close, trash } = useApplicationActions();
	const [interview, setInterview] = useState<{ open: boolean; entry: InterviewTimelineEntry | null }>({
		open: false,
		entry: null,
	});
	const [closing, setClosing] = useState(false);
	const [postingOpen, setPostingOpen] = useState(false);
	const [applying, setApplying] = useState(false);

	const next = getNextStage(application.status);
	const reached = PIPELINE.indexOf(application.status);
	const since = daysInStage(application);
	const closed = application.status === "closed";

	const onDelete = async () => {
		const confirmed = await confirm(t`Move this application to the trash?`, {
			description: t`“${application.role} · ${application.company}” leaves the pipeline but can be restored for 30 days.`,
			confirmText: t`Move to trash`,
		});
		if (!confirmed) return;
		trash.mutate({ id: application.id }, { onSuccess: onDeleted });
	};

	return (
		<>
			<div className="min-h-0 flex-1 overflow-y-auto">
				<header className="grid gap-4 border-b border-line px-5 pt-5 pb-4">
					<div className="flex items-start gap-3 pe-8">
						<span
							aria-hidden="true"
							className="grid size-10 shrink-0 place-items-center rounded-[9px] bg-sunken font-semibold text-ink-2"
						>
							{application.company.slice(0, 1).toUpperCase()}
						</span>
						<div className="grid min-w-0 flex-1 gap-0.5">
							<SheetTitle className="font-display text-[22px] leading-7 font-medium">{application.role}</SheetTitle>
							<SheetDescription className="flex flex-wrap items-center gap-x-1.5 text-sm text-ink-2">
								<span>{[application.company, application.location].filter(Boolean).join(" · ")}</span>
								{(application.sourceUrl || application.jobDescription) && (
									<>
										<span aria-hidden="true">·</span>
										{application.sourceUrl && !application.jobDescription ? (
											<a
												href={application.sourceUrl}
												target="_blank"
												rel="noreferrer"
												className="font-medium text-accent-text hover:underline"
											>
												<Trans>View posting</Trans>
											</a>
										) : (
											<button
												type="button"
												onClick={() => setPostingOpen(true)}
												className="font-medium text-accent-text hover:underline"
											>
												<Trans>View posting</Trans>
											</button>
										)}
									</>
								)}
							</SheetDescription>
						</div>
						<DropdownMenu>
							<DropdownMenuTrigger
								render={
									<Button size="icon-sm" variant="ghost" aria-label={t`Application options`} className="text-ink-3" />
								}
							>
								<Icon name="dots-three" />
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuItem onClick={() => onEditDetails(application)}>
									<Icon name="pencil-simple" size={18} />
									<Trans>Edit details…</Trans>
								</DropdownMenuItem>
								{!closed && (
									<DropdownMenuItem onClick={() => setClosing(true)}>
										<Icon name="check" size={18} />
										<Trans>Close application…</Trans>
									</DropdownMenuItem>
								)}
								<DropdownMenuSeparator />
								<DropdownMenuItem variant="destructive" onClick={onDelete}>
									<Icon name="trash" size={18} />
									<Trans>Move to trash…</Trans>
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>

					<div className="grid gap-2.5">
						<ol aria-label={t`Stages`} className="grid grid-cols-5 gap-1.5">
							{PIPELINE.map((stage, index) => (
								<li key={stage}>
									<button
										type="button"
										aria-current={stage === application.status ? "step" : undefined}
										onClick={() => {
											if (stage === application.status) return;
											if (application.status === "saved" && stage === "applied") setApplying(true);
											else moveTo(application, stage);
										}}
										className="grid w-full gap-1.5 text-start"
									>
										<span
											className="h-1.5 rounded-full transition-colors duration-standard"
											style={{
												background: !closed && index <= reached ? getStageColor(stage) : "var(--line)",
											}}
										/>
										<span
											className={cn(
												"truncate text-[11px]",
												stage === application.status ? "font-semibold text-ink" : "text-ink-3",
											)}
										>
											{getStageLabel(stage)}
										</span>
									</button>
								</li>
							))}
						</ol>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span className="flex items-center gap-1.5 text-sm">
								<span
									aria-hidden="true"
									className="size-2 rounded-full"
									style={{ background: getStageColor(application.status) }}
								/>
								<strong className="font-semibold">{getStageLabel(application.status)}</strong>
								<span className="text-ink-3">
									{closed && application.closedReason ? (
										<>· {getClosedReasonLabel(application.closedReason)}</>
									) : (
										<>
											· <Plural value={since} _0="since today" one="for # day" other="for # days" />
										</>
									)}
								</span>
							</span>
							{next && !closed && (
								<Button
									size="sm"
									variant="secondary"
									onClick={() => (application.status === "saved" ? setApplying(true) : moveTo(application, next))}
								>
									{application.status === "saved" ? (
										<Trans>Mark as applied</Trans>
									) : (
										<Trans>Move to {getStageLabel(next)}</Trans>
									)}
									<Icon name="arrow-right" size={16} />
								</Button>
							)}
						</div>
					</div>
				</header>

				<div className="grid gap-6 p-5">
					<NextStepCard
						application={application}
						onScheduleInterview={(entry) => setInterview({ open: true, entry })}
					/>
					<SentDocuments application={application} disabled={trash.isPending} />
					<Details application={application} locale={i18n.locale} />
					<ApplicationNotes application={application} />
					<Activity application={application} onOpenInterview={(entry) => setInterview({ open: true, entry })} />
				</div>
			</div>

			{/* One action: the workspace, or Reopen once closed. Close sits in ⋯ and the posting link in the header. */}
			<footer className="flex shrink-0 flex-col gap-2.5 border-t border-line bg-surface px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
				{!closed ? (
					<OpenWorkspaceButton application={application} />
				) : (
					<Button variant="secondary" className="sm:ms-auto" onClick={() => moveTo(application, "applied")}>
						<Trans>Reopen</Trans>
					</Button>
				)}
			</footer>

			<CloseDialog open={closing} onOpenChange={setClosing} onClose={(reason) => close(application, reason)} />
			<InterviewDialog
				application={application}
				interview={interview.entry}
				open={interview.open}
				onOpenChange={(open) => setInterview((currentValue) => ({ ...currentValue, open }))}
			/>
			<PostingDialog application={application} open={postingOpen} onOpenChange={setPostingOpen} />
			{applying && <MarkAppliedDialog application={application} onClose={() => setApplying(false)} />}
		</>
	);
}

/** Salary, Source, Applied and Contact. Salary and source edit in place. */
type FactKey = "salary" | "source";

type AddFactButtonProps = { label: string; addLabel: string; onClick: () => void };

/** A missing fact: one small button that opens its field, instead of a label over an empty dash. */
function AddFactButton({ label, addLabel, onClick }: AddFactButtonProps) {
	return (
		<Button size="sm" variant="ghost" aria-label={addLabel} className="text-ink-2" onClick={onClick}>
			<Icon name="plus" size={16} />
			{label}
		</Button>
	);
}

/**
 * DETAILS: only the facts that have a value (salary, source, date applied, contact, tags), then one row of buttons to
 * add the missing ones. Each fact edits in place.
 */
function Details({ application, locale }: { application: Application; locale: string }) {
	const invalidate = useInvalidateApplications();
	const [adding, setAdding] = useState<FactKey | null>(null);
	const [tagging, setTagging] = useState(false);
	const update = useMutation({
		...orpc.applications.update.mutationOptions(),
		onSuccess: () => invalidate(application.id),
		onError: () => toast.add({ type: "error", description: t`Couldn't save.` }),
	});
	const applied = new Date(application.appliedAt).toLocaleDateString(locale, {
		month: "short",
		day: "numeric",
		year: "numeric",
	});

	const facts: { key: FactKey; label: string; addLabel: string; value: string | null }[] = [
		{ key: "salary", label: t`Salary`, addLabel: t`Add salary`, value: application.salary },
		{ key: "source", label: t`Source`, addLabel: t`Add source`, value: application.source },
	];
	const shownFacts = facts.filter((fact) => fact.value || adding === fact.key);
	const missingFacts = facts.filter((fact) => !fact.value && adding !== fact.key);
	const hasApplied = application.status !== "saved";
	const hasContacts = application.contacts.length > 0;
	const showTags = application.tags.length > 0 || tagging;
	const contacts = (
		<Contacts
			contacts={application.contacts}
			disabled={update.isPending}
			onChange={(next) => update.mutate({ id: application.id, contacts: next })}
		/>
	);

	return (
		<section aria-labelledby="application-details" className="grid gap-3">
			<h3 id="application-details" className="text-xs font-semibold text-ink-3 uppercase">
				<Trans>Details</Trans>
			</h3>
			{(shownFacts.length > 0 || hasApplied || hasContacts || showTags) && (
				<dl className="grid grid-cols-2 gap-x-4 gap-y-3">
					{shownFacts.map((fact) => (
						<InlineFact
							key={fact.key}
							label={fact.label}
							value={fact.value}
							editing={adding === fact.key}
							onDone={() => setAdding(null)}
							onSave={(value) => update.mutate({ id: application.id, [fact.key]: value })}
						/>
					))}
					{hasApplied && (
						<div className="grid gap-0.5">
							<dt className="text-xs text-ink-3">
								<Trans>Applied</Trans>
							</dt>
							<dd className="text-sm font-medium">{applied}</dd>
						</div>
					)}
					{hasContacts && (
						<div className="grid gap-0.5">
							<dt className="text-xs text-ink-3">
								<Trans>Contact</Trans>
							</dt>
							<dd className="min-w-0">{contacts}</dd>
						</div>
					)}
					{showTags && (
						<div className="col-span-2 grid gap-1">
							<dt className="text-xs text-ink-3">
								<Trans>Tags</Trans>
							</dt>
							<dd>
								<Tags
									tags={application.tags}
									adding={tagging}
									onAdding={setTagging}
									onSave={(tags) => update.mutate({ id: application.id, tags })}
								/>
							</dd>
						</div>
					)}
				</dl>
			)}
			{(missingFacts.length > 0 || !hasContacts || !showTags) && (
				<div className="-ms-2.5 flex flex-wrap gap-1">
					{missingFacts.map((fact) => (
						<AddFactButton
							key={fact.key}
							label={fact.label}
							addLabel={fact.addLabel}
							onClick={() => setAdding(fact.key)}
						/>
					))}
					{!hasContacts && contacts}
					{!showTags && <AddFactButton label={t`Tag`} addLabel={t`Add tag`} onClick={() => setTagging(true)} />}
				</div>
			)}
		</section>
	);
}

type InlineFactProps = {
	label: string;
	value: string | null;
	/** Opened from its add button: start in the field. */
	editing?: boolean;
	onDone?: () => void;
	onSave: (value: string | null) => void;
};

/** A fact that edits in place: click to type, Enter or leaving saves, Esc cancels. */
function InlineFact({ label, value, editing = false, onDone, onSave }: InlineFactProps) {
	const id = useId();
	const [draft, setDraft] = useState<string | null>(editing ? (value ?? "") : null);

	const finish = () => {
		setDraft(null);
		onDone?.();
	};
	const commit = () => {
		if (draft === null) return;
		const next = draft.trim() || null;
		if (next !== (value ?? null)) onSave(next);
		finish();
	};

	return (
		<div className="grid gap-0.5">
			<dt className="text-xs text-ink-3">
				<label htmlFor={id}>{label}</label>
			</dt>
			<dd>
				{draft === null ? (
					<button
						id={id}
						type="button"
						onClick={() => setDraft(value ?? "")}
						className="w-full truncate rounded-md text-start text-sm font-medium hover:bg-hover"
					>
						{value}
					</button>
				) : (
					<Input
						id={id}
						autoFocus
						value={draft}
						className="h-8"
						onChange={(event) => setDraft(event.target.value)}
						onBlur={commit}
						onKeyDown={(event) => {
							if (isImeComposing(event)) return;
							if (event.key === "Enter") commit();
							if (event.key === "Escape") {
								event.stopPropagation();
								finish();
							}
						}}
					/>
				)}
			</dd>
		</div>
	);
}

type TagsProps = {
	tags: string[];
	adding: boolean;
	onAdding: (adding: boolean) => void;
	onSave: (tags: string[]) => void;
};

/** The tag chips, and a field for one more that stays open while tags are being typed. */
function Tags({ tags, adding, onAdding, onSave }: TagsProps) {
	const [tag, setTag] = useState("");

	return (
		<div className="flex flex-wrap items-center gap-1.5">
			{tags.map((value) => (
				<span key={value} className="flex h-7 items-center gap-1 rounded-md bg-sunken ps-2 text-xs">
					{value}
					<button
						type="button"
						aria-label={t`Remove ${value}`}
						onClick={() => onSave(tags.filter((item) => item !== value))}
						className="grid size-6 place-items-center rounded text-ink-3 hover:text-ink"
					>
						<Icon name="x" size={14} />
					</button>
				</span>
			))}
			{adding ? (
				<form
					onSubmit={(event) => {
						event.preventDefault();
						const value = tag.trim();
						setTag("");
						if (value && !tags.includes(value)) onSave([...tags, value]);
					}}
				>
					<Input
						autoFocus
						aria-label={t`Add a tag`}
						placeholder={t`Add a tag`}
						value={tag}
						className="h-8 w-36"
						onChange={(event) => setTag(event.target.value)}
						onBlur={() => {
							if (!tag.trim()) onAdding(false);
						}}
						onKeyDown={(event) => {
							if (event.key === "Escape") {
								event.stopPropagation();
								setTag("");
								onAdding(false);
							}
						}}
					/>
				</form>
			) : (
				<Button size="icon-xs" variant="ghost" aria-label={t`Add tag`} onClick={() => onAdding(true)}>
					<Icon name="plus" size={14} />
				</Button>
			)}
		</div>
	);
}

type PostingDialogProps = { application: Application; open: boolean; onOpenChange: (open: boolean) => void };

type MarkAppliedDialogProps = { application: Application; onClose: () => void };

function MarkAppliedDialog({ application, onClose }: MarkAppliedDialogProps) {
	const id = useId();
	const invalidate = useInvalidateApplications();
	const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
	const [resumeId, setResumeId] = useState(application.resumeId ?? "");
	const [coverLetterId, setCoverLetterId] = useState(application.coverLetterId ?? "");
	const [resumeFileSent, setResumeFileSent] = useState(true);
	const [letterFileSent, setLetterFileSent] = useState(true);
	const { data: documents } = useQuery(orpc.documents.list.queryOptions({ input: { trashed: false } }));
	const update = useMutation({
		...orpc.applications.update.mutationOptions(),
		onSuccess: () => {
			invalidate(application.id);
			onClose();
		},
	});
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent>
				<form
					className="grid gap-4"
					onSubmit={(event) => {
						event.preventDefault();
						update.mutate({
							id: application.id,
							status: "applied",
							stageEnteredAt: date,
							resumeId: resumeId || null,
							coverLetterId: coverLetterId || null,
							...(!resumeFileSent ? { resumeFileUrl: null, resumeFileName: null } : {}),
							...(!letterFileSent ? { coverLetterUrl: null, coverLetterName: null } : {}),
						});
					}}
				>
					<DialogHeader>
						<DialogTitle>
							<Trans>Mark as applied</Trans>
						</DialogTitle>
						<DialogDescription>
							<Trans>
								Confirm submission and choose the documents you actually sent. Their current versions will be saved.
							</Trans>
						</DialogDescription>
					</DialogHeader>
					<div className="grid gap-1.5">
						<label htmlFor={`${id}-date`}>
							<Trans>Application date</Trans>
						</label>
						<Input
							id={`${id}-date`}
							type="date"
							required
							value={date}
							onChange={(event) => setDate(event.target.value)}
						/>
					</div>
					<div className="grid gap-1.5">
						<label htmlFor={`${id}-resume`}>
							<Trans>Resume submitted (optional)</Trans>
						</label>
						<select
							id={`${id}-resume`}
							value={resumeId}
							onChange={(event) => setResumeId(event.target.value)}
							className="h-9 rounded-md border border-line bg-surface px-2 text-sm"
						>
							<option value="">{t`None`}</option>
							{documents
								?.filter((document) => document.type === "resume")
								.map((document) => (
									<option key={document.id} value={document.id}>
										{document.name}
									</option>
								))}
						</select>
					</div>
					<div className="grid gap-1.5">
						<label htmlFor={`${id}-letter`}>
							<Trans>Cover letter submitted (optional)</Trans>
						</label>
						<select
							id={`${id}-letter`}
							value={coverLetterId}
							onChange={(event) => setCoverLetterId(event.target.value)}
							className="h-9 rounded-md border border-line bg-surface px-2 text-sm"
						>
							<option value="">{t`None`}</option>
							{documents
								?.filter((document) => document.type === "letter")
								.map((document) => (
									<option key={document.id} value={document.id}>
										{document.name}
									</option>
								))}
						</select>
					</div>
					{application.resumeFileUrl && (
						<label className="flex items-center gap-2 text-sm">
							<input
								type="checkbox"
								checked={resumeFileSent}
								onChange={(event) => setResumeFileSent(event.target.checked)}
							/>
							<Trans>Submitted attached resume: {application.resumeFileName ?? "PDF"}</Trans>
						</label>
					)}
					{application.coverLetterUrl && (
						<label className="flex items-center gap-2 text-sm">
							<input
								type="checkbox"
								checked={letterFileSent}
								onChange={(event) => setLetterFileSent(event.target.checked)}
							/>
							<Trans>Submitted attached cover letter: {application.coverLetterName ?? "PDF"}</Trans>
						</label>
					)}
					{update.error && (
						<p role="alert" className="text-sm text-danger-text">
							{getOrpcErrorMessage(update.error, { fallback: t`Couldn't record submission. Try again.` })}
						</p>
					)}
					<Button type="submit" disabled={!date || update.isPending}>
						<Trans>Confirm applied</Trans>
					</Button>
				</form>
			</DialogContent>
		</Dialog>
	);
}

/** The saved posting: its link, what it asks for, and its text. */
function PostingDialog({ application, open, onOpenChange }: PostingDialogProps) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>
						{application.role} · {application.company}
					</DialogTitle>
					<DialogDescription>
						{application.sourceUrl ? (
							<a
								href={application.sourceUrl}
								target="_blank"
								rel="noreferrer"
								className="text-accent-text hover:underline"
							>
								{application.sourceUrl}
							</a>
						) : (
							<Trans>The posting saved with this application.</Trans>
						)}
					</DialogDescription>
				</DialogHeader>
				{application.postingSource && (
					<p className="text-xs text-ink-3">
						{application.postingSource.method === "paste" ? (
							<Trans>Pasted description</Trans>
						) : (
							<Trans>
								Retrieved {application.postingSource.retrievedAt} using {application.postingSource.method}. Retrieval
								time does not establish origin freshness.
							</Trans>
						)}
					</p>
				)}
				{(application.postingSource?.truncated || application.postingSource?.completeness === "incomplete") && (
					<p className="text-xs text-warn-text" role="alert">
						<Trans>This saved description is clipped or incomplete. Review before preparing documents.</Trans>
					</p>
				)}
				{application.requirements.length > 0 && (
					<section aria-labelledby="posting-requirements" className="grid gap-2">
						<h3 id="posting-requirements" className="text-xs font-semibold text-ink-3 uppercase">
							<Trans>What it asks for</Trans>
						</h3>
						<ul className="flex flex-wrap gap-1.5">
							{application.requirements.map((requirement) => (
								<li key={requirement} className="rounded-md bg-sunken px-2 py-1 text-xs">
									{requirement}
								</li>
							))}
						</ul>
					</section>
				)}
				{application.jobDescription && (
					<p className="text-sm leading-6 whitespace-pre-wrap text-ink-2">{application.jobDescription}</p>
				)}
			</DialogContent>
		</Dialog>
	);
}

/** Opens the application's workspace on the tab for its stage: the panel's one primary action, since the work happens there. */
export function OpenWorkspaceButton({ application }: { application: Application }) {
	const navigate = useNavigate();
	const hintId = useId();
	return (
		<>
			<p id={hintId} className="text-xs leading-[17px] text-balance text-ink-3 sm:flex-1">
				<Trans>Prepare this application and practise the interview in the workspace.</Trans>
			</p>
			<Button
				className="max-sm:w-full"
				aria-describedby={hintId}
				onClick={() =>
					void navigate({
						to: "/dashboard/applications/$applicationId/{-$tab}",
						params: { applicationId: application.id },
					})
				}
			>
				<Icon name="arrow-right" size={18} />
				<Trans>Open workspace</Trans>
			</Button>
		</>
	);
}
