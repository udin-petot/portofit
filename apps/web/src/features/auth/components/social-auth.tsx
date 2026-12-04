import type { RouterOutput } from "@/libs/orpc/client";
import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearch } from "@tanstack/react-router";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Skeleton } from "@reactive-resume/ui/components/skeleton";
import { toast } from "@reactive-resume/ui/components/toast";
import { cn } from "@reactive-resume/utils/style";
import { getOAuthSignInOptions, isOAuthRedirect } from "../redirect";
import { authClient } from "@/libs/auth/client";
import { ENTER_CLASS } from "@/libs/motion";
import { orpc } from "@/libs/orpc/client";
import { sessionQueryKey } from "@/libs/root-context";

type SocialAuthProps = {
	/** Shown under the buttons, e.g. what signing up with Google agrees to. */
	note?: ReactNode;
	/** Separates the buttons from the email form below them; off when email sign-in is disabled. */
	divider: boolean;
};

/** Google, GitHub (and a configured custom provider) above the email form. Renders nothing when none is set up. */
export function SocialAuth({ note, divider }: SocialAuthProps) {
	const { data: providers = {}, isLoading } = useQuery(orpc.auth.providers.list.queryOptions());

	if (isLoading)
		return (
			<div className="mb-6 grid grid-cols-2 gap-3">
				<Skeleton className="h-11 w-full" />
				<Skeleton className="h-11 w-full" />
			</div>
		);
	if (!("google" in providers) && !("github" in providers) && !("custom" in providers)) return null;

	return (
		<div className="mb-6 grid gap-3">
			<SocialAuthButtons providers={providers} />

			{note}

			{divider && (
				<div className="mt-3 flex items-center gap-3 text-xs text-ink-3">
					<hr className="flex-1 border-line" />
					<Trans comment="Divider between the Google button and the email sign-in or sign-up form">or with email</Trans>
					<hr className="flex-1 border-line" />
				</div>
			)}
		</div>
	);
}

/** Google's four-colour "G", as its sign-in buttons show it. */
function GoogleMark() {
	return (
		<svg aria-hidden="true" viewBox="0 0 18 18" className="size-[18px] shrink-0">
			<path
				fill="#4285F4"
				d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.87 2.68-6.62Z"
			/>
			<path
				fill="#34A853"
				d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z"
			/>
			<path
				fill="#FBBC05"
				d="M3.96 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3-2.33Z"
			/>
			<path
				fill="#EA4335"
				d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z"
			/>
		</svg>
	);
}

/** GitHub's mark, in the text colour so it follows light and dark themes. */
function GithubMark() {
	return (
		<svg aria-hidden="true" viewBox="0 0 16 16" className="size-[18px] shrink-0 fill-current">
			<path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38l-.01-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48l-.01 2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
		</svg>
	);
}

type SocialAuthButtonsProps = {
	providers: RouterOutput["auth"]["providers"]["list"];
};

function SocialAuthButtons({ providers }: SocialAuthButtonsProps) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { callbackURL } = useSearch({ from: "/auth" });

	const runSignIn = async (fn: () => Promise<{ data?: unknown; error: { message?: string | undefined } | null }>) => {
		const toastId = toast.add({ type: "loading", description: t`Signing in...` });
		const { data, error } = await fn();
		if (error) {
			toast.add({
				type: "error",
				description:
					error.message ||
					t({
						comment: "Fallback toast when sign-in fails without an error message",
						message: "Failed to sign in. Please try again.",
					}),
				id: toastId,
			});
			return;
		}
		toast.close(toastId);
		if (isOAuthRedirect(data)) return;
		await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
		await router.invalidate();
	};

	const count = ["google", "github", "custom"].filter((key) => key in providers).length;

	return (
		<div className={cn(ENTER_CLASS, "grid gap-3", count > 1 && "grid-cols-2")}>
			{"google" in providers && (
				<Button
					variant="secondary"
					className="h-11 w-full"
					onClick={() =>
						runSignIn(() =>
							authClient.signIn.social({
								provider: "google",
								callbackURL: callbackURL ?? "/dashboard",
								...getOAuthSignInOptions(callbackURL),
							}),
						)
					}
				>
					<GoogleMark />
					<Trans comment="Brand name label for Google social sign-in button">Google</Trans>
				</Button>
			)}
			{"github" in providers && (
				<Button
					variant="secondary"
					className="h-11 w-full"
					onClick={() =>
						runSignIn(() =>
							authClient.signIn.social({
								provider: "github",
								callbackURL: callbackURL ?? "/dashboard",
								...getOAuthSignInOptions(callbackURL),
							}),
						)
					}
				>
					<GithubMark />
					<Trans comment="Brand name label for GitHub social sign-in button">GitHub</Trans>
				</Button>
			)}
			{"custom" in providers && (
				<Button
					variant="secondary"
					className="h-11 w-full"
					onClick={() =>
						runSignIn(() =>
							authClient.signIn.social({
								provider: "custom",
								callbackURL: callbackURL ?? "/dashboard",
								...getOAuthSignInOptions(callbackURL),
							}),
						)
					}
				>
					<Icon name="key" size={16} />
					{providers.custom}
				</Button>
			)}
		</div>
	);
}
