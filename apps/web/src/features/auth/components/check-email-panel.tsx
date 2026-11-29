import type { ReactNode } from "react";
import { Trans } from "@lingui/react/macro";
import { useState } from "react";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { AuthPanel } from "./auth-panel";

type Props = {
	email: string;
	onResend: () => Promise<void>;
};

/**
 * Layar setelah mendaftar dengan email. Akun belum punya sesi sampai link verifikasi diklik,
 * jadi panel ini menggantikan formulir dan menyediakan jalan kirim ulang.
 */
export function CheckEmailPanel({ email, onResend }: Props): ReactNode {
	const [sending, setSending] = useState(false);

	const resend = async () => {
		setSending(true);
		try {
			await onResend();
		} finally {
			setSending(false);
		}
	};

	return (
		<AuthPanel
			title={<Trans>Check your email</Trans>}
			footer={
				<>
					<Trans>Already verified?</Trans>{" "}
					<a href="/auth/login" className="font-medium text-ink underline underline-offset-4">
						<Trans>Sign in</Trans>
					</a>
				</>
			}
		>
			<div className="space-y-4">
				<p className="text-sm leading-6 text-ink-2">
					<Trans>
						We sent a verification link to <strong className="font-medium text-ink">{email}</strong>. Open it, then sign
						in.
					</Trans>
				</p>

				<Button className="h-11 w-full" variant="secondary" loading={sending} onClick={() => void resend()}>
					<Icon name="envelope-simple" size={16} />
					<Trans>Resend the link</Trans>
				</Button>

				<p className="text-[12.5px] leading-5 text-ink-3">
					<Trans>
						If this address is already registered, no new email is sent. Try signing in or use Forgot password.
					</Trans>
				</p>
			</div>
		</AuthPanel>
	);
}
