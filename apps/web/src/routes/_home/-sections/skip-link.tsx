import { Trans } from "@lingui/react/macro";

/**
 * The first stop for a keyboard: jumps past the site header to the page's `#main-content`. The marketing layout renders
 * it for its pages; the template pages sit outside that layout, so they render it themselves.
 */
export function SkipLink() {
	return (
		<a
			href="#main-content"
			className="sr-only focus:not-sr-only focus:fixed focus:inset-s-4 focus:top-4 focus:z-100 focus:rounded-md focus:bg-bg focus:px-4 focus:py-2 focus:text-ink focus:shadow-lg focus:ring-2 focus:ring-accent"
		>
			<Trans>Skip to main content</Trans>
		</a>
	);
}
