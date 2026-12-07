import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { Icon } from "@reactive-resume/ui/components/icon";
import { cn } from "@reactive-resume/utils/style";

type ExampleResultProps = {
	/** The paywall's short form: the tailored line, the letter's opening and the score. */
	compact?: boolean;
	className?: string;
};

type PartProps = { title: ReactNode; children: ReactNode };

function Part({ title, children }: PartProps) {
	return (
		<div className="border-t border-line pt-3">
			<h3 className="mb-2 text-[13px] font-semibold text-ink">{title}</h3>
			{children}
		</div>
	);
}

const keyword = "rounded-[3px] bg-accent-soft px-0.5 text-accent-text";

/**
 * What one application credit makes, for the sample persona and an invented posting, before anyone pays (UX-06).
 * Static text: it calls no AI and spends nothing, and it says on its face that it is an example, not the reader's data.
 */
export function ExampleResult({ compact = false, className }: ExampleResultProps) {
	return (
		<div className={cn("rounded-xl border border-line bg-surface p-4", className)}>
			<p className="flex flex-wrap items-center gap-2 text-[13px] leading-5 text-ink-2">
				<span className="rounded-full bg-sunken px-2 py-0.5 text-xs font-medium text-ink-2">
					<Trans>Example</Trans>
				</span>
				<span>
					<Trans>Rizky Pratama applies for Office Administrator at PT Arunika Logistik.</Trans>{" "}
					{compact ? null : <Trans>Not your data.</Trans>}
				</span>
			</p>

			<div className={cn("mt-3.5 grid gap-4", !compact && "md:grid-cols-3")}>
				<Part title={<Trans>Tailored resume</Trans>}>
					{compact ? null : (
						<>
							<p className="text-xs text-ink-3">
								<Trans>Before</Trans>
							</p>
							<p className="text-sm text-ink-3 line-through decoration-line-2">
								<Trans>Prepared meeting schedules, vendor correspondence and the monthly office spending recap.</Trans>
							</p>
							<p className="mt-2 text-xs text-ink-3">
								<Trans>After</Trans>
							</p>
						</>
					)}
					<p className="text-sm text-ink">
						<Trans>
							Prepared meeting schedules and vendor correspondence, and recapped monthly office spending in{" "}
							<mark className={keyword}>Microsoft Excel</mark> for <mark className={keyword}>procurement</mark> reports.
						</Trans>
					</p>
				</Part>

				<Part title={<Trans>Cover letter</Trans>}>
					<div className="grid gap-1 text-sm leading-5 text-ink-2">
						{compact ? null : (
							<p>
								<Trans>Dear PT Arunika Logistik hiring team,</Trans>
							</p>
						)}
						<p>
							<Trans>
								I am Rizky Pratama, an office administrator with three years of experience managing archives and office
								schedules.
							</Trans>{" "}
							{compact ? null : (
								<Trans>
									This Office Administrator role matches my work organising 1,200 digital documents at Nusantara
									Digital.
								</Trans>
							)}
						</p>
					</div>
				</Part>

				<Part title={<Trans>Match score</Trans>}>
					<p className="flex items-baseline gap-1.5">
						<span className="text-[28px] leading-8 font-semibold text-ink tabular-nums">82</span>
						<span className="text-[13px] text-ink-3">
							<Trans>out of 100</Trans>
						</span>
					</p>
					{compact ? null : (
						<ul className="mt-2 grid gap-1.5 text-[13px] leading-5 text-ink-2">
							<li className="flex gap-2">
								<Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
								<span className="sr-only">{t`Met:`}</span>
								<Trans>Document archiving</Trans>
							</li>
							<li className="flex gap-2">
								<Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
								<span className="sr-only">{t`Met:`}</span>
								Microsoft Excel
							</li>
							<li className="flex gap-2">
								<Icon name="warning-circle" size={16} className="mt-0.5 shrink-0 text-warn-text" aria-hidden />
								<Trans>Procurement administration, not yet on the resume</Trans>
							</li>
						</ul>
					)}
				</Part>
			</div>
		</div>
	);
}
