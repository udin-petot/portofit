import type { QueryClient } from "@tanstack/react-query";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useSelector } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import "@/libs/zod-config";
import z from "zod";
import { Alert, AlertDescription, AlertTitle } from "@reactive-resume/ui/components/alert";
import { Button } from "@reactive-resume/ui/components/button";
import { FormControl, FormItem, FormLabel, FormMessage } from "@reactive-resume/ui/components/form";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Input } from "@reactive-resume/ui/components/input";
import { toast } from "@reactive-resume/ui/components/toast";
import { AuthPanel } from "../components/auth-panel";
import { SocialAuth } from "../components/social-auth";
import { getAuthRedirectOptions, getOAuthSignInOptions, isOAuthRedirect } from "../redirect";
import { isUnverifiedError } from "../verification-error";
import { PasswordInput } from "@/components/input/password-input";
import { authClient } from "@/libs/auth/client";
import { sessionQueryKey } from "@/libs/root-context";
import { useAppForm } from "@/libs/tanstack-form";

const formSchema = z.object({
	identifier: z.string().trim().toLowerCase(),
	password: z.string().min(6).max(64),
});

type Props = {
	disableEmailAuth: boolean;
	disableSignups: boolean;
	allowGuestLogin: boolean;
};

type SubmitLoginOptions = {
	value: z.infer<typeof formSchema>;
	callbackURL: string | undefined;
	reauthenticate: boolean | undefined;
	navigate: ReturnType<typeof useNavigate>;
	queryClient: QueryClient;
	router: ReturnType<typeof useRouter>;
};

async function submitLogin({
	value,
	callbackURL,
	reauthenticate,
	navigate,
	queryClient,
	router,
}: SubmitLoginOptions): Promise<"unverified" | null> {
	const toastId = toast.add({ type: "loading", description: t`Signing in...` });

	try {
		const isEmail = value.identifier.includes("@");

		const result = isEmail
			? await authClient.signIn.email({
					email: value.identifier,
					password: value.password,
					...getOAuthSignInOptions(callbackURL),
				})
			: await authClient.signIn.username({
					username: value.identifier,
					password: value.password,
					...getOAuthSignInOptions(callbackURL),
				});

		if (result.error) {
			if (isEmail && isUnverifiedError(result.error)) {
				toast.close(toastId);
				return "unverified";
			}

			toast.add({
				type: "error",
				description:
					result.error.message ||
					t({
						comment: "Fallback toast when sign-in fails and no server error message is available",
						message: "Failed to sign in. Please try again.",
					}),
				id: toastId,
			});
			return null;
		}

		const requiresTwoFactor =
			result.data &&
			typeof result.data === "object" &&
			"twoFactorRedirect" in result.data &&
			result.data.twoFactorRedirect;

		if (requiresTwoFactor) {
			toast.close(toastId);
			void navigate({ to: "/auth/verify-2fa", search: { callbackURL, reauthenticate }, replace: true });
			return null;
		}

		toast.close(toastId);
		if (isOAuthRedirect(result.data)) return null;
		await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
		await router.invalidate();
		void navigate(getAuthRedirectOptions(callbackURL));
		return null;
	} catch {
		toast.add({ type: "error", description: t`Failed to sign in. Please try again.`, id: toastId });
		return null;
	}
}

export function LoginPage({ disableEmailAuth, disableSignups, allowGuestLogin }: Props) {
	const router = useRouter();
	const { callbackURL, reauthenticate } = useSearch({ from: "/auth" });
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

	const form = useAppForm({
		defaultValues: { identifier: "", password: "" },
		validators: { onSubmit: formSchema },
		onSubmit: async ({ value }) => {
			const outcome = await submitLogin({ value, callbackURL, reauthenticate, navigate, queryClient, router });
			setUnverifiedEmail(outcome === "unverified" && value.identifier.includes("@") ? value.identifier : null);
		},
	});

	const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);

	const guestSignIn = useMutation({
		mutationFn: async () => {
			const { error } = await authClient.signIn.anonymous();
			if (error) throw new Error(error.message);
			await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
			await router.invalidate();
			void navigate(getAuthRedirectOptions(callbackURL));
		},
		onError: (error) =>
			toast.add({ type: "error", description: error.message || t`Couldn't continue as a guest. Please try again.` }),
	});

	const resendVerification = async () => {
		if (!unverifiedEmail) return;

		const { error } = await authClient.sendVerificationEmail({ email: unverifiedEmail, callbackURL: "/auth/login" });
		toast.add(
			error
				? {
						type: "error",
						description: error.message || t`Couldn't send the email. Try again.`,
					}
				: { type: "success", description: t`We sent a new verification link to ${unverifiedEmail}.` },
		);
	};

	return (
		<AuthPanel
			title={<Trans comment="Title on the login page">Sign in</Trans>}
			description={<Trans>Use your email, or a social account.</Trans>}
			footer={
				!disableSignups ? (
					<>
						<Trans>No account?</Trans>{" "}
						<Link
							to="/auth/register"
							search={{ callbackURL, reauthenticate }}
							className="font-medium text-ink underline underline-offset-4"
						>
							<Trans comment="Call-to-action link from login page to account registration page">Create one</Trans>
						</Link>
					</>
				) : undefined
			}
		>
			{unverifiedEmail ? (
				<Alert variant="info" className="mb-4">
					<Icon name="envelope-simple" />
					<AlertTitle>
						<Trans>Email not verified</Trans>
					</AlertTitle>
					<AlertDescription>
						<p>
							<Trans>
								We sent a new verification link to <strong className="font-medium">{unverifiedEmail}</strong>. Check
								your inbox, then sign in.
							</Trans>
						</p>
						<Button variant="secondary" size="sm" className="mt-2" onClick={() => void resendVerification()}>
							<Trans>Resend the link</Trans>
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			{!disableEmailAuth && (
				<form
					className="space-y-4"
					onSubmit={(event) => {
						event.preventDefault();
						event.stopPropagation();
						void form.handleSubmit();
					}}
				>
					<form.Field name="identifier">
						{(field) => (
							<FormItem hasError={field.state.meta.isTouched && field.state.meta.errors.length > 0}>
								<FormLabel>
									<Trans comment="Label for login identifier input that accepts email or username">
										Email or username
									</Trans>
								</FormLabel>
								<FormControl
									render={
										<Input
											autoComplete="section-login username webauthn"
											placeholder="nama@email.com"
											className="lowercase"
											name={field.name}
											value={field.state.value}
											onBlur={field.handleBlur}
											onChange={(event) => field.handleChange(event.target.value)}
										/>
									}
								/>
								<FormMessage errors={field.state.meta.errors} />
							</FormItem>
						)}
					</form.Field>

					<form.Field name="password">
						{(field) => (
							<FormItem hasError={field.state.meta.isTouched && field.state.meta.errors.length > 0}>
								<div className="flex items-baseline justify-between gap-3">
									<FormLabel>
										<Trans comment="Label for password input on login form">Password</Trans>
									</FormLabel>

									<Button
										tabIndex={-1}
										variant="link"
										nativeButton={false}
										className="h-auto p-0 text-xs leading-none"
										render={
											<Link to="/auth/forgot-password">
												<Trans comment="Link label to password reset page from login form">Forgot?</Trans>
											</Link>
										}
									/>
								</div>
								<FormControl
									render={
										<PasswordInput
											minLength={6}
											maxLength={64}
											autoComplete="section-login current-password"
											name={field.name}
											value={field.state.value}
											onBlur={field.handleBlur}
											onChange={(event) => field.handleChange(event.target.value)}
										/>
									}
								/>
								<FormMessage errors={field.state.meta.errors} />
							</FormItem>
						)}
					</form.Field>

					<Button type="submit" className="h-11 w-full" disabled={isSubmitting}>
						<Trans comment="Primary action button label on login form">Sign in</Trans>
					</Button>
				</form>
			)}

			<div className={disableEmailAuth ? undefined : "mt-5"}>
				<SocialAuth />
			</div>

			{allowGuestLogin && (
				<div className="mt-4 flex items-center justify-center gap-1.5 text-[12.5px] text-ink-3">
					<Trans>Just looking?</Trans>
					<button
						type="button"
						onClick={() => guestSignIn.mutate()}
						disabled={guestSignIn.isPending}
						className="touch-target relative text-ink-2 hover:text-ink disabled:opacity-60"
					>
						{guestSignIn.isPending ? <Trans>Opening the editor...</Trans> : <Trans>Continue as a guest</Trans>}
					</button>
				</div>
			)}
		</AuthPanel>
	);
}
