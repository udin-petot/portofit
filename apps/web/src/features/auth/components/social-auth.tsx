import type { RouterOutput } from "@/libs/orpc/client";
import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { GithubLogoIcon, GoogleLogoIcon } from "@phosphor-icons/react";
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
					<GoogleLogoIcon className="text-[#4285F4]" />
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
					<GithubLogoIcon />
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
