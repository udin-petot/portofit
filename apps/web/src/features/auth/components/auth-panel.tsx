import type { ReactNode } from "react";

type Props = {
	title: ReactNode;
	description?: ReactNode;
	footer?: ReactNode;
	children: ReactNode;
};

/**
 * What every auth page is made of: a heading, an optional description, the page's body, and an optional line under it
 * that holds the link to the sibling page. No card around it; the page itself is the frame.
 */
export function AuthPanel({ title, description, footer, children }: Props) {
	return (
		<section data-auth-panel>
			<h1 className="font-display text-[28px] leading-9 font-medium text-ink">{title}</h1>

			{description ? <p className="mt-2 text-sm leading-6 text-ink-2">{description}</p> : null}

			<div className="mt-6">{children}</div>

			{footer ? (
				<div data-auth-panel-footer className="mt-6 text-center text-sm text-ink-2">
					{footer}
				</div>
			) : null}
		</section>
	);
}
