import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { createFileRoute } from "@tanstack/react-router";
import { templateSchema } from "@reactive-resume/schema/templates";
import { templates } from "@/dialogs/resume/template/data";
import { labelClass } from "@/features/homepage/ui";
import { TemplateGallery } from "@/features/templates/gallery";
import { previewPageCounts } from "@/features/templates/preview-pages";
import { getTemplatesMeta } from "@/libs/seo";
import { Header } from "@/routes/_home/-sections/header";
import { SkipLink } from "@/routes/_home/-sections/skip-link";

export const Route = createFileRoute("/templates/$")({
	component: TemplateRoute,
	head: () => {
		const { title, description } = getTemplatesMeta();
		return { meta: [{ title }, { name: "description", content: description }] };
	},
});

/**
 * Browsing templates used to be impossible without an account: a bare /templates answered "Template tidak ditemukan",
 * so the 28 layouts the homepage advertises were never seen before sign-up. The list now lives here, and each card
 * opens the PDF preview that already existed.
 */
function TemplateNotFound() {
	return (
		<>
			<SkipLink />
			<Header />
			<main id="main-content" className="grid min-h-svh place-items-center px-6">
				<div className="grid max-w-md gap-3 text-center">
					<h1 className="font-sans text-2xl font-semibold text-ink">
						<Trans>Template not found</Trans>
					</h1>
					<p className="text-sm text-ink-2">
						<Trans>
							This address only shows template previews. Pick one from the list, or start from your own document.
						</Trans>
					</p>
					<div className="mt-2 flex justify-center gap-2">
						<a href="/templates" className="rounded-md bg-accent px-3.5 py-2 text-sm font-semibold text-on-accent">
							<Trans>All templates</Trans>
						</a>
						<a href="/dashboard" className="rounded-md border border-line-2 px-3.5 py-2 text-sm text-ink">
							<Trans>Open dashboard</Trans>
						</a>
					</div>
				</div>
			</main>
		</>
	);
}

type TemplatePreviewProps = { slug: string };

/**
 * The sample resume, one image per page (tooling/templates/preview-pages.mjs), under the site header with a bar back to
 * the gallery. It used to be the PDF in an iframe, which
 * phones cannot show: Chrome on Android has no inline PDF viewer and answered "This content is blocked".
 */
function TemplatePreview({ slug }: TemplatePreviewProps) {
	const parsed = templateSchema.safeParse(slug);
	if (!parsed.success) return <TemplateNotFound />;
	const template = parsed.data;
	const { name } = templates[template];
	const pages = Array.from({ length: previewPageCounts[template] }, (_, index) => index + 1);

	return (
		<>
			<SkipLink />
			<Header />
			{/* The site header is fixed and 65px tall, so the page makes room for it. */}
			<main id="main-content" className="flex min-h-svh flex-col pt-16">
				<div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-(--gutter)">
					<a href="/templates" className="font-ui text-sm text-ink-2 transition-colors hover:text-ink">
						<Trans>All templates</Trans>
					</a>
					<span className={labelClass}>{name}</span>
					<a
						href={`/dashboard?template=${encodeURIComponent(template)}`}
						className="rounded-full bg-accent px-3.5 py-1.5 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
					>
						<Trans>Use this template</Trans>
					</a>
				</div>
				<div className="grid flex-1 content-start justify-items-center gap-4 bg-sunken px-4 py-6 sm:gap-6 sm:py-10">
					{pages.map((page) => (
						<img
							key={page}
							src={`/templates/pages/${template}-${page}.webp`}
							alt={t`${name} template, page ${page}`}
							width={1020}
							height={1443}
							loading={page === 1 ? "eager" : "lazy"}
							decoding="async"
							className="h-auto w-full max-w-[816px] border border-line bg-white"
						/>
					))}
				</div>
			</main>
		</>
	);
}

function TemplateRoute() {
	const params = Route.useParams();
	const splat = params._splat ?? "";
	if (!splat) return <TemplateGallery />;
	return <TemplatePreview slug={splat.split(".")[0] ?? ""} />;
}
