import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { Button, buttonVariants } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { AddApplicationDialog } from "../components/add-application-dialog";
import { applicationsListQueryKey, applicationsListQueryOptions } from "../queries";
import { useDialogStore } from "@/dialogs/store";
import { PrepareBar } from "@/features/career/workspace/prepare-bar";
import { getOrpcErrorMessage } from "@/libs/error-message";
import { orpc, type RouterOutput } from "@/libs/orpc/client";

type Application = RouterOutput["applications"]["list"][number];
type Match = { score: number; strengths: string[]; gaps: string[] };

type StartPageProps = {
	applicationId: string | undefined;
	onChoose: (applicationId: string) => void;
};

/**
 * One job from posting to prepared files: the job, the resume to start from, a free match score from this week's
 * allowance, then the tailored resume and cover letter for one application credit.
 */
export function StartPage({ applicationId, onChoose }: StartPageProps) {
	const applications = useQuery(applicationsListQueryOptions());
	const application = applications.data?.find((item) => item.id === applicationId) ?? null;
	const [adding, setAdding] = useState(false);
	const ready = Boolean(application?.resumeId && application.jobDescription);

	return (
		<>
			<ol className="grid gap-3">
				<Step number={1} title={t`The job`} done={Boolean(application)}>
					{application ? (
						<div className="flex flex-wrap items-center justify-between gap-2">
							<p className="text-sm">
								<span className="font-medium">{application.role}</span>
								<span className="text-ink-2"> · {application.company}</span>
							</p>
							<Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
								<Trans>Another job</Trans>
							</Button>
							{application.jobDescription ? null : (
								<p className="flex w-full flex-wrap items-center gap-2 text-[13px] leading-5 text-ink-2">
									<Trans>This job has no posting saved yet.</Trans>
									<Link
										to="/dashboard/applications/$applicationId/{-$tab}"
										params={{ applicationId: application.id, tab: "apply" }}
										className={buttonVariants({ size: "sm", variant: "secondary" })}
									>
										<Icon name="clipboard-text" size={16} />
										<Trans>Add the job posting</Trans>
									</Link>
								</p>
							)}
						</div>
					) : (
						<div className="grid justify-items-start gap-2">
							<p className="text-[13px] leading-5 text-ink-2">
								<Trans>Paste the posting link or its text. The posting stays with the job.</Trans>
							</p>
							<Button size="sm" onClick={() => setAdding(true)}>
								<Icon name="clipboard-text" size={16} />
								<Trans>Paste a job posting</Trans>
							</Button>
						</div>
					)}
				</Step>

				<Step number={2} title={t`Your resume`} done={Boolean(application?.resumeId)} locked={!application}>
					{application ? <ResumeStep application={application} /> : null}
				</Step>

				<Step number={3} title={t`Free match score`} done={application?.matchScore != null} locked={!ready}>
					{application && ready ? <ScoreStep application={application} /> : null}
				</Step>

				<Step number={4} title={t`Tailored resume and cover letter`} done={false} locked={!ready}>
					{application && ready ? (
						<PrepareBar application={application} className="rounded-lg border-0 px-3 md:px-3" />
					) : null}
				</Step>
			</ol>

			<AddApplicationDialog
				open={adding}
				onOpenChange={setAdding}
				initialStage="saved"
				offerPrepare={false}
				onAdded={(id) => {
					setAdding(false);
					onChoose(id);
				}}
			/>
		</>
	);
}

type StepProps = { number: number; title: string; done: boolean; locked?: boolean; children: ReactNode };

function Step({ number, title, done, locked = false, children }: StepProps) {
	const id = useId();
	return (
		<li aria-labelledby={id} className={cn("rounded-xl border border-line bg-surface p-4", locked && "opacity-60")}>
			<div className="flex items-center gap-2">
				<span
					className={cn(
						"grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
						done ? "text-accent-ink bg-accent" : "bg-sunken text-ink-3",
					)}
				>
					{done ? <Icon name="check" size={12} /> : number}
				</span>
				<h2 id={id} className="text-sm font-semibold">
					{title}
				</h2>
			</div>
			{children ? <div className="mt-3 ps-7">{children}</div> : null}
		</li>
	);
}

function ResumeStep({ application }: { application: Application }) {
	const id = useId();
	const queryClient = useQueryClient();
	const openDialog = useDialogStore((state) => state.openDialog);
	const dialogOpen = useDialogStore((state) => state.open);
	const { data: documents } = useQuery(orpc.documents.list.queryOptions({ input: { trashed: false } }));
	const update = useMutation(orpc.applications.update.mutationOptions());
	const resumes = documents?.filter((document) => document.type === "resume") ?? [];

	// An import from the New dialog links the resume to this job; show it once the dialog closes.
	useEffect(() => {
		if (!dialogOpen) void queryClient.invalidateQueries({ queryKey: applicationsListQueryKey() });
	}, [dialogOpen, queryClient]);

	const choose = (resumeId: string) =>
		update.mutate(
			{ id: application.id, resumeId: resumeId || null },
			{
				onError: (error) =>
					toast.add({
						type: "error",
						description: getOrpcErrorMessage(error, { fallback: t`Couldn't link the resume.` }),
					}),
			},
		);

	return (
		<div className="flex flex-wrap items-center gap-2">
			<label htmlFor={id} className="sr-only">
				<Trans>Resume to start from</Trans>
			</label>
			<select
				id={id}
				value={application.resumeId ?? ""}
				disabled={update.isPending}
				onChange={(event) => choose(event.target.value)}
				className="h-9 max-w-full min-w-0 rounded-md border border-line bg-surface px-2 text-sm"
			>
				<option value="">{t`Choose a resume`}</option>
				{resumes.map((resume) => (
					<option key={resume.id} value={resume.id}>
						{resume.name}
					</option>
				))}
			</select>
			<Button
				size="sm"
				variant="secondary"
				onClick={() => openDialog("document.new", { applicationId: application.id })}
			>
				<Icon name="upload-simple" size={16} />
				<Trans>Import a resume</Trans>
			</Button>
		</div>
	);
}

function ScoreStep({ application }: { application: Application }) {
	const { i18n } = useLingui();
	const queryClient = useQueryClient();
	const quota = useQuery(orpc.quota.status.queryOptions());
	const score = useMutation(orpc.applications.ai.matchScore.mutationOptions());
	const saved = (application.aiMetadata as { matchScore?: Match } | null)?.matchScore;
	const match: Match | undefined = score.data ?? (saved && typeof saved.score === "number" ? saved : undefined);
	const left = quota.data?.features.find((line) => line.feature === "job_match")?.remaining;
	const resetDay = quota.data
		? new Intl.DateTimeFormat(i18n.locale, { weekday: "long" }).format(new Date(quota.data.resetAt))
		: "";

	const run = () =>
		score.mutate(
			{ id: application.id },
			{
				onSettled: () => {
					void queryClient.invalidateQueries({ queryKey: orpc.quota.status.key() });
					void queryClient.invalidateQueries({ queryKey: applicationsListQueryKey() });
				},
				onError: (error) =>
					toast.add({
						type: "error",
						description: getOrpcErrorMessage(error, { fallback: t`Couldn't check the match.` }),
					}),
			},
		);

	return (
		<div className="grid gap-3">
			{match ? (
				<div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:gap-6">
					<p className="flex items-baseline gap-1">
						<span className="font-display text-[40px] leading-none font-medium">{match.score}</span>
						<span className="text-sm text-ink-3">/100</span>
					</p>
					<div className="grid gap-2 text-[13px] leading-5">
						{match.strengths.length > 0 ? (
							<MatchList icon="check" tone="text-accent-text" label={t`Already fits`} items={match.strengths} />
						) : null}
						{match.gaps.length > 0 ? (
							<MatchList icon="question" tone="text-ink-3" label={t`Missing from your resume`} items={match.gaps} />
						) : null}
					</div>
				</div>
			) : null}
			<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
				{left === 0 ? (
					<p className="text-[13px] leading-5 text-ink-2">
						<Trans>This week's free match checks are used up. They come back on {resetDay}.</Trans>
					</p>
				) : (
					<>
						<Button size="sm" variant={match ? "secondary" : "primary"} loading={score.isPending} onClick={run}>
							<Icon name="list-magnifying-glass" size={16} />
							{match ? <Trans>Check again</Trans> : <Trans>Check my match</Trans>}
						</Button>
						{typeof left === "number" ? (
							<span className="text-xs text-ink-3">
								<Trans>Free · {left} left this week</Trans>
							</span>
						) : null}
					</>
				)}
			</div>
		</div>
	);
}

type MatchListProps = { icon: "check" | "question"; tone: string; label: string; items: string[] };

function MatchList({ icon, tone, label, items }: MatchListProps) {
	return (
		<div>
			<p className="text-xs font-medium text-ink-2">{label}</p>
			<ul className="mt-1 grid gap-1">
				{items.slice(0, 3).map((item) => (
					<li key={item} className="flex items-start gap-1.5">
						<Icon name={icon} size={16} className={cn("mt-0.5 shrink-0", tone)} />
						<span>{item}</span>
					</li>
				))}
			</ul>
		</div>
	);
}
