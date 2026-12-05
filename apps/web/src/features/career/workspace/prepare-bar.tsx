import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { ORPCError } from "@orpc/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { useDialogStore } from "@/dialogs/store";
import { showApplicationCreditNeeded } from "@/features/billing/credit-toast";
import { getOrpcErrorMessage } from "@/libs/error-message";
import { orpc } from "@/libs/orpc/client";

type PrepareBarProps = {
	application: { id: string; resumeId: string | null; jobDescription: string | null };
	className?: string;
};

/**
 * Satu tombol, satu kredit: CV disesuaikan, surat lamaran, dan skor kecocokan.
 * Selalu tampil sampai lamaran dikirim, supaya pengguna tahu apa yang bisa dibeli di sini. Kalau CV atau lowongan
 * belum ada, bar menyebut yang kurang dengan tombol untuk melengkapinya, bukan tombol Siapkan yang tidak mungkin jalan.
 */
export function PrepareBar({ application, className }: PrepareBarProps) {
	const navigate = useNavigate();
	const openDialog = useDialogStore((state) => state.openDialog);
	const balances = useQuery(orpc.billing.balances.queryOptions());
	const prepare = useMutation(orpc.applications.ai.prepare.mutationOptions());

	const needsResume = !application.resumeId;
	const needsPosting = !application.jobDescription;
	const credits = balances.data?.application;

	const run = async () => {
		try {
			const result = await prepare.mutateAsync({ id: application.id });
			toast.add({
				description: t`Ready: ${result.resumeName}, one cover letter, and a match score of ${result.score}.`,
			});
			void navigate({
				to: "/dashboard/applications/$applicationId/{-$tab}",
				params: { applicationId: application.id, tab: "apply" },
				viewTransition: false,
			});
		} catch (error) {
			const code = error instanceof ORPCError ? (error.data as { code?: string } | undefined)?.code : undefined;
			if (code === "CREDIT_REQUIRED") {
				showApplicationCreditNeeded(
					t`This package needs 1 application credit: a tailored resume, a cover letter, and a match score.`,
					() => void navigate({ to: "/dashboard/beli-kredit" }),
				);
				return;
			}
			toast.add({
				type: "error",
				description: getOrpcErrorMessage(error, {
					fallback: t`Couldn't prepare the documents.`,
					byCode: {
						PRECONDITION_FAILED: t`This application is already marked as applied, so the version you sent can't be replaced. Prepare from an application you haven't sent yet.`,
					},
				}),
			});
		}
	};

	return (
		<div
			className={cn(
				"flex flex-wrap items-center justify-between gap-3 border-b border-line bg-sunken px-4 py-2.5 md:px-6",
				className,
			)}
		>
			<p className="text-xs leading-5 text-ink-2">
				<Trans>One credit: a tailored resume, a cover letter, and a match score for this job.</Trans>
				{typeof credits === "number" ? (
					<>
						{" "}
						<Trans>Application credits left: {credits}.</Trans>
					</>
				) : null}
			</p>
			{needsResume || needsPosting ? (
				<div className="flex flex-wrap items-center gap-2">
					<span className="text-xs text-ink-2">
						<Trans>Still needed:</Trans>
					</span>
					{needsResume ? (
						<Button
							size="sm"
							variant="secondary"
							onClick={() => openDialog("document.new", { step: "copy", applicationId: application.id })}
						>
							<Icon name="copy" size={16} />
							<Trans>Link a resume</Trans>
						</Button>
					) : null}
					{needsPosting ? (
						<Button
							size="sm"
							variant="secondary"
							onClick={() =>
								void navigate({
									to: "/dashboard/applications/$applicationId/{-$tab}",
									params: { applicationId: application.id, tab: "apply" },
									viewTransition: false,
								})
							}
						>
							<Icon name="clipboard-text" size={16} />
							<Trans>Add the job posting</Trans>
						</Button>
					) : null}
				</div>
			) : (
				<Button size="sm" loading={prepare.isPending} onClick={() => void run()}>
					<Icon name="sparkle" size={16} />
					{prepare.isPending ? <Trans>Preparing…</Trans> : <Trans>Prepare this application</Trans>}
				</Button>
			)}
		</div>
	);
}
