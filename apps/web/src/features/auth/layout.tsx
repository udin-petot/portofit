import { Trans } from "@lingui/react/macro";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { BrandIcon } from "@reactive-resume/ui/components/brand-icon";
import { Icon } from "@reactive-resume/ui/components/icon";

/** Auth pages other than sign-in and sign-up need an obvious way back; the logo alone is not enough. */
function AuthBackLink() {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	// Sign-up already links back to sign-in under its form.
	if (pathname === "/auth" || pathname === "/auth/login" || pathname === "/auth/register") return null;

	return (
		<Link
			to="/auth/login"
			className="mb-4 inline-flex items-center gap-1.5 self-start text-sm text-ink-2 underline-offset-4 transition-colors hover:text-ink hover:underline"
		>
			<Icon name="arrow-left" size={16} />
			<Trans>Back to sign in</Trans>
		</Link>
	);
}

function Brand() {
	return (
		<Link to="/" className="flex h-9 items-center gap-2.5 self-start">
			<BrandIcon variant="icon" alt="" className="size-6 shrink-0" />
			<span className="text-sm font-semibold text-ink">PortoFit</span>
		</Link>
	);
}

/** Phones and tablets: a curved band of the brand colour across the top of the screen. */
function AuthWave() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 390 170"
			preserveAspectRatio="none"
			className="pointer-events-none absolute inset-x-0 top-0 h-[170px] w-full lg:hidden"
		>
			<path d="M0 0H390V96C318 140 248 64 168 100C104 129 52 158 0 128Z" className="fill-accent-soft" />
			<path d="M236 0C222 44 252 70 300 76C346 82 372 108 390 126V0Z" className="fill-accent opacity-80" />
		</svg>
	);
}

/** Wide screens: the brand panel beside the form, with the paper plane doodle from the homepage. */
function AuthAside() {
	return (
		<aside className="hidden w-[44%] shrink-0 flex-col justify-between bg-accent-soft p-10 lg:flex">
			<Brand />
			<img
				src="/doodles/plane.webp"
				alt=""
				className="mx-auto w-[min(300px,80%)] mix-blend-multiply dark:mix-blend-screen dark:invert"
			/>
			<p className="font-display text-[26px] leading-9 text-accent-text">
				<Trans comment="Line on the sign-in and sign-up side panel">Get your next application ready.</Trans>
			</p>
		</aside>
	);
}

export function AuthLayout() {
	return (
		<div className="min-h-svh w-full bg-raised lg:grid lg:place-items-center lg:bg-sunken lg:p-8">
			<a
				href="#main-content"
				className="sr-only focus:not-sr-only focus:fixed focus:inset-s-4 focus:top-4 focus:z-100 focus:rounded-md focus:bg-bg focus:px-4 focus:py-2 focus:text-ink focus:shadow-lg focus:ring-2 focus:ring-accent"
			>
				<Trans>Skip to main content</Trans>
			</a>
			<div className="relative flex min-h-svh w-full overflow-hidden lg:min-h-[640px] lg:max-w-[1040px] lg:rounded-2xl lg:bg-raised lg:shadow-e3">
				<AuthWave />
				<AuthAside />

				<div className="relative flex flex-1 flex-col px-5 pt-5 pb-8 lg:px-14 lg:py-12">
					<div className="lg:hidden">
						<Brand />
					</div>

					<main
						id="main-content"
						className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center pt-24 lg:pt-0"
					>
						<AuthBackLink />
						<Outlet />
					</main>
				</div>
			</div>
		</div>
	);
}
