import { Trans } from "@lingui/react/macro";
import { useRouteContext } from "@tanstack/react-router";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { DataSection } from "./data";
import { ProfileSection } from "./profile";
import { SecuritySection } from "./security";
import { useSignOut } from "@/hooks/use-sign-out";

export function AccountSettings() {
	const { session } = useRouteContext({ from: "/dashboard" });
	return (
		<>
			{/* The settings nav already shows which page this is; the h1 names it for screen readers (D-08). */}
			<h1 className="sr-only">
				<Trans>Profile and security</Trans>
			</h1>
			<ProfileSection session={session} />
			<SecuritySection />
			<DataSection />
			<div className="border-t border-line pt-6">
				<SignOutButton />
			</div>
		</>
	);
}

export function SignOutButton() {
	const signOut = useSignOut();

	return (
		<Button variant="secondary" onClick={() => void signOut()}>
			<Icon name="sign-out" size={18} />
			<Trans>Log out</Trans>
		</Button>
	);
}
