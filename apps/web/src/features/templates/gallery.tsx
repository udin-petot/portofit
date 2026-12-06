import type { TemplateFilter } from "./filters";
import type { Template } from "@reactive-resume/schema/templates";
/**
 * The public gallery at /templates. Kept out of the route file so the build can prerender it
 * (features/homepage/prerender.tsx) without the router: the page is indexable, so its cards belong in the first
 * response. The first row of cards is on screen at load, so those images load eagerly and the first one is the
 * page's LCP image.
 *
 * It sits under the site header, and filters with the chips the editor's Design panel uses. Each card is the sample
 * page, the name and the layout; the cards used to repeat a capitalised "Preview" label and a paragraph each.
 */
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useState } from "react";
import { hiddenTemplates } from "@reactive-resume/schema/templates";
import { matchesTemplateFilter, TemplateFilterChips, templateLayoutTags } from "./filters";
import { templates } from "@/dialogs/resume/template/data";
import { Header } from "@/routes/_home/-sections/header";
import { SkipLink } from "@/routes/_home/-sections/skip-link";

const listed = (Object.keys(templates) as Template[]).filter((id) => !hiddenTemplates.has(id));

// Two cards to a row on a phone and four on a wide screen, so the first four are on screen at load.
const EAGER_IMAGES = 4;

export function TemplateGallery() {
	const [filter, setFilter] = useState<TemplateFilter>("all");
	const shown = listed.filter((id) => matchesTemplateFilter(id, filter));

	return (
		<>
			<SkipLink />
			<Header />
			{/* The site header is fixed and 65px tall, so the page makes room for it. */}
			<main id="main-content" className="min-h-svh pt-20">
				<div className="mx-auto max-w-[1440px] px-(--gutter) pt-8 pb-16">
					<div className="grid max-w-3xl justify-items-start gap-3">
						<h1 className="font-anybody text-[clamp(38px,5vw,72px)] leading-[.98] font-light tracking-[-.03em] text-balance text-ink">
							<Trans>Pick a resume template</Trans>
						</h1>
						<p className="font-display text-[clamp(17px,1.3vw,21px)] leading-normal text-pretty text-ink-2">
							<Trans>One-column templates are the safest for ATS.</Trans>
						</p>
						<a
							href="/dashboard"
							className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
						>
							<Trans>Build a free resume</Trans>
						</a>
					</div>

					<div className="mt-10">
						<TemplateFilterChips value={filter} onValueChange={setFilter} shown={shown.length} total={listed.length} />
					</div>

					<ul
						aria-label={t`Templates`}
						className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4"
					>
						{shown.map((id, index) => {
							const { name, imageUrl } = templates[id];
							return (
								<li key={id}>
									<a href={`/templates/${id}`} className="group block">
										<div className="overflow-hidden rounded-lg border border-line bg-surface">
											<img
												src={imageUrl}
												alt={t`Sample ${name} resume`}
												width={510}
												height={720}
												loading={index < EAGER_IMAGES ? "eager" : "lazy"}
												fetchPriority={index === 0 ? "high" : undefined}
												decoding="async"
												className="h-auto w-full transition-transform duration-500 ease-out group-hover:scale-[1.015]"
											/>
										</div>
										<h2 className="mt-2.5 font-ui text-[15px] font-semibold text-ink">{name}</h2>
										<p className="mt-0.5 font-ui text-[13px] text-ink-3">{templateLayoutTags(id)}</p>
									</a>
								</li>
							);
						})}
					</ul>
				</div>
			</main>
		</>
	);
}
