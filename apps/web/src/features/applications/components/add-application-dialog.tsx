import type { RouterOutput } from "@/libs/orpc/client";
import { t } from "@lingui/core/macro";
import { Plural, Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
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
import { Input } from "@reactive-resume/ui/components/input";
import { Label } from "@reactive-resume/ui/components/label";
import { SegmentedControl, SegmentedControlItem } from "@reactive-resume/ui/components/segmented-control";
import { Textarea } from "@reactive-resume/ui/components/textarea";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { useInvalidateApplications } from "../use-application-actions";
import { useDialogStore } from "@/dialogs/store";
import { AiProviderLoadState } from "@/features/settings/integrations/ai-provider-load-state";
import { useHasUsableAiProvider } from "@/features/settings/integrations/hooks/use-has-usable-ai-provider";
import { getOrpcErrorMessage } from "@/libs/error-message";
import { client, orpc } from "@/libs/orpc/client";
import { safeHref } from "@/libs/safe-href";

type Parsed = RouterOutput["applications"]["ai"]["parsePosting"];
export type ApplicationStartStage = "saved" | "applied" | "interview";
type Stage = ApplicationStartStage;

const STAGES: readonly Stage[] = ["saved", "applied", "interview"];
const MAX_POSTING_CHARS = 20_000;

const isLink = (value: string) => /^https?:\/\/\S+$/i.test(value.trim());

/**
 * Hasil pencarian datang sebagai judul "Role in Location | ... at Company".
 * Diisi lebih dulu supaya orang tidak mengetik ulang tiga kolom yang sudah terlihat di kartunya.
 */
function splitSearchTitle(title: string) {
	const clean = title.replace(/\s+/g, " ").trim();
	const atIndex = clean.lastIndexOf(" at ");
	const head = atIndex > 0 ? clean.slice(0, atIndex) : clean;
	const company = atIndex > 0 ? clean.slice(atIndex + 4).trim() : "";
	const place = head.includes(" | ") ? head.slice(0, head.indexOf(" | ")) : head;
	const inIndex = place.indexOf(" in ");
	const role = inIndex > 0 ? place.slice(0, inIndex).trim() : "";
	const location = inIndex > 0 ? place.slice(inIndex + 4).trim() : "";
	const usable = (value: string) => (value.length > 0 && value.length <= 80 ? value : "");
	return { role: usable(role), company: usable(company), location: usable(location) };
}

type AddApplicationDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onAdded: (id: string) => void;
	initialStage?: ApplicationStartStage;
	/** Off where the page itself prepares the resume next, so the dialog offers one way forward. */
	offerPrepare?: boolean;
};

/**
 * Add an application from a pasted link or posting. The posting is read (the page's own job data, or the AI
 * provider when one is set up) into role and company, which stay editable; the posting itself is saved with the
 * application for Check, the assistant and letters. Add, or Add and tailor a resume.
 */
export function AddApplicationDialog({
	open,
	onOpenChange,
	onAdded,
	initialStage = "saved",
	offerPrepare = true,
}: AddApplicationDialogProps) {
	// A fresh form for every open, kept in place while the dialog animates closed.
	const [instance, setInstance] = useState(0);
	const [wasOpen, setWasOpen] = useState(open);
	if (open !== wasOpen) {
		setWasOpen(open);
		if (open) setInstance((count) => count + 1);
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[85svh] overflow-y-auto pb-0 sm:max-w-[560px]">
				<AddApplicationForm
					key={instance}
					initialStage={initialStage}
					offerPrepare={offerPrepare}
					onClose={() => onOpenChange(false)}
					onAdded={onAdded}
				/>
			</DialogContent>
		</Dialog>
	);
}

type AddApplicationFormProps = {
	initialStage: ApplicationStartStage;
	offerPrepare: boolean;
	onClose: () => void;
	onAdded: (id: string) => void;
};

function AddApplicationForm({ initialStage, offerPrepare, onClose, onAdded }: AddApplicationFormProps) {
	const id = useId();
	const { data: webAccess } = useQuery(orpc.webAccess.status.queryOptions());
	const { data: documents } = useQuery(orpc.documents.list.queryOptions({ input: { trashed: false } }));
	const [query, setQuery] = useState("");
	const search = useMutation(orpc.applications.ai.searchPostings.mutationOptions());
	const [input, setInput] = useState("");
	const [role, setRole] = useState("");
	const [company, setCompany] = useState("");
	const [stage, setStage] = useState<Stage>(initialStage);
	const [stageDate, setStageDate] = useState(() => new Date().toLocaleDateString("en-CA"));
	const [resumeId, setResumeId] = useState("");
	const [coverLetterId, setCoverLetterId] = useState("");
	const [location, setLocation] = useState("");
	const [salary, setSalary] = useState("");
	const [pasteOpen, setPasteOpen] = useState(false);
	const [pastedText, setPastedText] = useState("");
	const [description, setDescription] = useState<string | null>(null);
	const [reading, setReading] = useState<{ text: string; result: Parsed } | null>(null);
	const providerState = useHasUsableAiProvider();
	const { hasUsableProvider } = providerState;
	const invalidate = useInvalidateApplications();
	const openDialog = useDialogStore((state) => state.openDialog);

	const controller = useRef<AbortController | null>(null);
	useEffect(() => () => controller.current?.abort(), []);
	const read = useMutation({
		...orpc.applications.ai.parsePosting.mutationOptions(),
		mutationFn: (value) =>
			client.applications.ai.parsePosting(value, controller.current ? { signal: controller.current.signal } : {}),
	});
	const resetRead = () => {
		controller.current?.abort();
		read.reset();
		setReading(null);
	};
	const create = useMutation(orpc.applications.create.mutationOptions());

	const text = (pasteOpen ? pastedText : input).trim();
	const sourceLink = isLink(input.trim()) ? input.trim() : null;
	const link = !pasteOpen && Boolean(sourceLink);
	const readable = text.length > 8 && (link || hasUsableProvider);
	const parsed = reading?.text === text ? reading.result : null;
	const clipped = Boolean(parsed?.postingSource.truncated || (!link && text.length > MAX_POSTING_CHARS));
	const readPosting = () => {
		if (!readable || read.isPending) return;
		const request = new AbortController();
		controller.current = request;
		read.mutate(
			{ input: text },
			{
				onSuccess: (result) => {
					if (request.signal.aborted) return;
					setReading({ text, result });
					setRole((current) => current || result.role);
					setCompany((current) => current || result.company);
					setLocation((current) => current || result.location);
					setSalary((current) => current || result.salary);
					setDescription(result.jobDescription);
				},
				onError: () => {
					if (link && !request.signal.aborted) setPasteOpen(true);
				},
			},
		);
	};

	const ready =
		role.trim().length > 0 &&
		company.trim().length > 0 &&
		(stage === "saved" || Boolean(stageDate)) &&
		!read.isPending &&
		!create.isPending;

	const add = async (tailor: boolean) => {
		if (!ready) return;
		// Tautan yang tidak terbaca akan tersimpan tanpa teks lowongan, dan semua fitur berbayar mati karenanya.
		if (link && !(description ?? "").trim()) {
			toast.add({
				type: "error",
				description: t`That link couldn't be read. Paste the posting text instead.`,
			});
			setPasteOpen(true);
			return;
		}
		const posting = {
			company: company.trim(),
			role: role.trim(),
			status: stage,
			...(location.trim() ? { location: location.trim() } : {}),
			...(salary.trim() ? { salary: salary.trim() } : {}),
			...(parsed?.requirements.length ? { requirements: parsed.requirements } : {}),
			...(sourceLink ? { sourceUrl: sourceLink } : {}),
			...(stage !== "saved" && stageDate ? { stageEnteredAt: stageDate } : {}),
			...(resumeId ? { resumeId } : {}),
			...(stage !== "saved" && coverLetterId ? { coverLetterId } : {}),
			jobDescription: (description ?? (!link ? text : "")).slice(0, MAX_POSTING_CHARS) || null,
			postingSource:
				parsed?.postingSource ??
				(!link && text
					? {
							method: "paste" as const,
							format: "text" as const,
							truncated: clipped,
							completeness: clipped ? ("incomplete" as const) : ("unknown" as const),
						}
					: null),
		};
		try {
			const applicationId = await create.mutateAsync(posting);
			invalidate();
			toast.add({
				description:
					stage === "saved"
						? t`Saved ${role.trim()} at ${company.trim()} to saved jobs. This is not an application yet.`
						: t`Added ${role.trim()} at ${company.trim()}`,
			});
			onClose();
			if (tailor)
				openDialog("document.new", { step: "copy", applicationId, ...(resumeId ? { sourceResumeId: resumeId } : {}) });
			else onAdded(applicationId);
		} catch (error) {
			toast.add({
				type: "error",
				description: getOrpcErrorMessage(error, { fallback: t`Couldn't add the application.` }),
			});
		}
	};

	return (
		<form
			className="grid gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				void add(false);
			}}
		>
			<DialogHeader>
				<DialogTitle>{stage === "saved" ? t`Save a job` : t`Add application`}</DialogTitle>
				<DialogDescription>
					{stage === "saved"
						? t`Save a job you have not applied to yet. It stays out of your applications until you mark it applied.`
						: t`Record a job you already applied to, including the date and files you sent.`}
				</DialogDescription>
			</DialogHeader>

			{webAccess?.search && (
				<section className="grid gap-2" aria-labelledby={`${id}-search-label`}>
					<Label id={`${id}-search-label`} htmlFor={`${id}-search`}>
						<Trans>Search job postings</Trans>
					</Label>
					<div className="flex gap-2">
						<Input
							id={`${id}-search`}
							value={query}
							maxLength={500}
							placeholder={t`Role, company or location`}
							onChange={(event) => {
								setQuery(event.target.value);
								search.reset();
							}}
							onKeyDown={(event) => {
								if (event.key === "Enter" && !event.nativeEvent.isComposing) {
									event.preventDefault();
									if (query.trim().length >= 2 && !search.isPending) search.mutate({ query });
								}
							}}
						/>
						<Button
							type="button"
							variant="secondary"
							disabled={query.trim().length < 2 || search.isPending || create.isPending}
							onClick={() => search.mutate({ query })}
						>
							<Trans>Search</Trans>
						</Button>
					</div>
					{search.isPending && (
						<p className="text-xs text-ink-3" role="status">
							<Trans>Searching job postings…</Trans>
						</p>
					)}
					{search.error && (
						<p className="text-xs text-danger-text" role="alert">
							{getOrpcErrorMessage(search.error, {
								fallback: t`Job search failed. Try again or paste a posting link.`,
							})}
						</p>
					)}
					{search.data?.length === 0 && (
						<p className="text-xs text-ink-3" role="status">
							<Trans>No postings found. Try different keywords.</Trans>
						</p>
					)}
					{search.data && search.data.length > 0 && (
						<ul className="grid gap-2">
							{search.data.map((result) => (
								<li key={result.url} className="rounded-lg border border-line p-3">
									<strong className="text-sm font-medium">{result.title}</strong>
									<p className="line-clamp-2 text-xs text-ink-3">{result.description}</p>
									<div className="mt-2 flex items-center gap-3">
										{safeHref(result.url) && (
											<a
												href={safeHref(result.url)}
												target="_blank"
												rel="noreferrer"
												className="text-xs text-accent-text hover:underline"
											>
												<Trans>View posting</Trans>
											</a>
										)}
										<Button
											type="button"
											size="sm"
											variant="secondary"
											disabled={read.isPending || create.isPending}
											onClick={() => {
												const found = splitSearchTitle(result.title);
												setInput(result.url);
												setPasteOpen(false);
												setDescription(null);
												resetRead();
												setRole(found.role);
												setCompany(found.company);
												setLocation(found.location);
												setSalary("");
												search.reset();
											}}
										>
											<Trans>Use posting</Trans>
										</Button>
									</div>
								</li>
							))}
						</ul>
					)}
				</section>
			)}

			<div className="grid gap-1.5">
				<Label htmlFor={`${id}-posting`}>
					<Trans>Job link or posting text</Trans>
				</Label>
				<Textarea
					id={`${id}-posting`}
					rows={4}
					value={input}
					maxLength={100_000}
					placeholder="https://…"
					onChange={(event) => {
						setInput(event.target.value);
						setDescription(null);
						setPasteOpen(false);
						resetRead();
					}}
					autoFocus
				/>
				{sourceLink && (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => {
							setPasteOpen(true);
							setDescription(null);
							resetRead();
						}}
					>
						<Trans>Paste description instead</Trans>
					</Button>
				)}
				{pasteOpen && (
					<div className="grid gap-1.5">
						<Label htmlFor={`${id}-recovery`}>
							<Trans>Pasted description</Trans>
						</Label>
						<Textarea
							id={`${id}-recovery`}
							rows={5}
							value={pastedText}
							maxLength={100_000}
							onChange={(event) => {
								setPastedText(event.target.value);
								setDescription(null);
								resetRead();
							}}
						/>
						<p className="text-xs text-ink-3">
							<Trans>The original link stays with this job.</Trans>
						</p>
					</div>
				)}
				{readable && (
					<Button type="button" variant="secondary" size="sm" disabled={read.isPending} onClick={readPosting}>
						<Trans>Read posting</Trans>
					</Button>
				)}
				{(clipped || parsed?.postingSource.completeness === "incomplete") && (
					<p className="text-xs text-warn-text" role="alert">
						<Trans>
							This description is clipped or incomplete. Review it or paste the full description before preparing.
						</Trans>
					</p>
				)}
				{parsed?.enrichmentWarning === "quota-exhausted" ? (
					<p className="text-xs text-warn-text" role="status">
						<Trans>
							This week's free AI posting reads are used up, so AI didn't read this posting. They come back on Monday.
						</Trans>
					</p>
				) : parsed?.enrichmentWarning ? (
					<p className="text-xs text-warn-text" role="status">
						<Trans>AI couldn't fill the details. The posting is retained; complete the fields manually.</Trans>
					</p>
				) : null}
				{parsed?.postingSource.fallbackReason && (
					<p className="text-xs text-warn-text" role="status">
						<Trans>Enhanced reading was unavailable. The built-in reader retrieved this posting.</Trans>
					</p>
				)}
				{parsed && description !== null && (
					<div className="grid gap-1.5">
						<Label htmlFor={`${id}-description`}>
							<Trans>Saved description</Trans>
						</Label>
						<Textarea
							id={`${id}-description`}
							rows={5}
							maxLength={MAX_POSTING_CHARS}
							value={description}
							onChange={(event) => setDescription(event.target.value)}
						/>
						{parsed.postingSource.retrievedAt && (
							<p className="text-xs text-ink-3">
								<Trans>
									Retrieved {parsed.postingSource.retrievedAt}. Origin freshness is unknown unless reported.
								</Trans>
							</p>
						)}
					</div>
				)}
				{providerState.isUnavailable && !link ? (
					<AiProviderLoadState state={providerState} />
				) : (
					<ReadStatus
						text={text}
						link={link}
						readable={readable}
						pending={read.isPending}
						error={read.error}
						parsed={parsed}
						ai={hasUsableProvider}
					/>
				)}
			</div>

			<div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-role`}>
						<Trans>Role</Trans>
						<RequiredMark />
					</Label>
					<Input id={`${id}-role`} value={role} aria-required onChange={(event) => setRole(event.target.value)} />
				</div>
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-company`}>
						<Trans>Company</Trans>
						<RequiredMark />
					</Label>
					<Input
						id={`${id}-company`}
						value={company}
						aria-required
						onChange={(event) => setCompany(event.target.value)}
					/>
				</div>
			</div>

			<div className="grid gap-1.5">
				<span id={`${id}-stage`} className="text-sm font-medium">
					<Trans>Stage</Trans>
				</span>
				<SegmentedControl
					aria-labelledby={`${id}-stage`}
					value={stage}
					onValueChange={(value) => setStage(value as Stage)}
					className="h-auto w-fit max-w-full flex-wrap pointer-coarse:h-auto"
				>
					{STAGES.map((value) => (
						<SegmentedControlItem
							key={value}
							value={value}
							className="min-h-7 max-w-full flex-auto [overflow-wrap:anywhere] whitespace-normal"
						>
							{value === "saved" ? (
								<Trans>Not applied yet</Trans>
							) : value === "applied" ? (
								<Trans>Already applied</Trans>
							) : (
								<Trans>Already interviewing</Trans>
							)}
						</SegmentedControlItem>
					))}
				</SegmentedControl>
			</div>

			<div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-location`}>
						<Trans>Location</Trans>
					</Label>
					<Input id={`${id}-location`} value={location} onChange={(event) => setLocation(event.target.value)} />
				</div>
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-salary`}>
						<Trans>Salary</Trans>
					</Label>
					<Input id={`${id}-salary`} value={salary} onChange={(event) => setSalary(event.target.value)} />
				</div>
			</div>
			{stage !== "saved" && (
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-date`}>
						<Trans>Application date</Trans>
					</Label>
					<Input
						id={`${id}-date`}
						type="date"
						value={stageDate}
						required
						onChange={(event) => setStageDate(event.target.value)}
					/>
				</div>
			)}
			<div className="grid gap-1.5">
				<Label htmlFor={`${id}-resume`}>
					{stage === "saved" ? <Trans>Resume (optional)</Trans> : <Trans>Resume submitted (optional)</Trans>}
				</Label>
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
			{stage !== "saved" && (
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-letter`}>
						<Trans>Cover letter submitted (optional)</Trans>
					</Label>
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
			)}
			<DialogFooter className="sticky bottom-0 z-10 -mx-6 mt-2 border-t border-line bg-raised px-6 py-3">
				<Button
					type="button"
					variant={offerPrepare ? "secondary" : "primary"}
					disabled={!ready}
					onClick={() => void add(false)}
				>
					{stage === "saved" ? <Trans>Save job</Trans> : <Trans>Add application</Trans>}
				</Button>
				{offerPrepare ? (
					<Button type="button" disabled={!ready} onClick={() => void add(true)}>
						{stage === "saved" ? <Trans>Save and copy a resume</Trans> : <Trans>Add and copy a resume</Trans>}
					</Button>
				) : null}
			</DialogFooter>
		</form>
	);
}

/** The edit form's mark for a field the add buttons wait for; the input itself carries aria-required. */
function RequiredMark() {
	return (
		<span aria-hidden="true" className="text-danger-text">
			{" "}
			*
		</span>
	);
}

type ReadStatusProps = {
	text: string;
	link: boolean;
	readable: boolean;
	pending: boolean;
	error: unknown;
	parsed: Parsed | null;
	ai: boolean;
};

/** What reading the posting found, or why the fields need filling in by hand. */
function ReadStatus({ text, link, readable, pending, error, parsed, ai }: ReadStatusProps) {
	const base = "flex items-start gap-1.5 text-xs leading-[17px]";

	if (!text) {
		return (
			<p className={cn(base, "text-ink-3")}>
				<Trans>We read the page and save the posting for fit checks, the AI assistant and your cover letter.</Trans>
			</p>
		);
	}
	if (pending) {
		return (
			<p className={cn(base, "text-ink-2")} role="status">
				{link ? <Trans>Reading the link…</Trans> : <Trans>Reading the posting…</Trans>}
			</p>
		);
	}
	if (error) {
		return (
			<p className={cn(base, "text-warn-text")} role="alert">
				<Icon name="warning-circle" size={16} className="shrink-0" />
				{getOrpcErrorMessage(error, {
					byCode: { POSTING_UNREADABLE: t`That link couldn't be read. Paste the posting text instead.` },
					fallback: t`The posting couldn't be read. Fill in the role and company.`,
				})}
			</p>
		);
	}
	if (parsed && (!parsed.role.trim() || !parsed.company.trim())) {
		return (
			<p className={cn(base, "text-warn-text")} role="status">
				<Icon name="warning-circle" size={16} className="shrink-0" />
				<Trans>Some job details couldn't be read. Fill in the role and company, or paste one job's posting text.</Trans>
			</p>
		);
	}
	if (parsed?.filledBy === "ai") {
		return (
			<p className={cn(base, "text-accent-text")} role="status">
				<Icon name="check-circle" size={16} className="shrink-0" />
				<Plural
					value={parsed.requirements.length}
					one="Found role, company and # requirement. Review the details before saving."
					other="Found role, company and # requirements. Review the details before saving."
				/>
			</p>
		);
	}
	if (parsed?.filledBy === "page") {
		return (
			<p className={cn(base, "text-accent-text")} role="status">
				<Icon name="check-circle" size={16} className="shrink-0" />
				<Trans>Found the role and company on the page. Review the details before saving.</Trans>
			</p>
		);
	}

	return (
		<p className={cn(base, "text-ink-3")}>
			{link && readable ? (
				<Trans>The page had no job details to read. Fill in the role and company.</Trans>
			) : ai ? (
				<Trans>Fill in the role and company. The posting is saved with the application.</Trans>
			) : (
				<Trans>Fill in the role and company. Connect an AI provider in settings to read them from the posting.</Trans>
			)}
		</p>
	);
}
