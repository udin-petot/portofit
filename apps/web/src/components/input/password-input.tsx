import { t } from "@lingui/core/macro";
import { useToggle } from "usehooks-ts";
import { Button } from "@reactive-resume/ui/components/button";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Input } from "@reactive-resume/ui/components/input";
import { cn } from "@reactive-resume/utils/style";

type PasswordInputProps = Omit<React.ComponentProps<"input">, "type">;

/** A password field with its show/hide toggle inside it, so it is as wide as the fields around it. */
export function PasswordInput({ className, ...props }: PasswordInputProps) {
	const [visible, toggleVisible] = useToggle(false);

	return (
		<div className="relative">
			<Input {...props} type={visible ? "text" : "password"} className={cn("pe-10", className)} />

			<Button
				size="icon"
				variant="ghost"
				type="button"
				className="absolute inset-e-0 top-1/2 -translate-y-1/2 text-ink-2"
				onClick={toggleVisible}
				aria-pressed={visible}
				aria-label={
					visible
						? t({
								comment: "Accessible label for button that hides a visible password",
								message: "Hide password",
							})
						: t({
								comment: "Accessible label for button that reveals a masked password",
								message: "Show password",
							})
				}
			>
				<Icon name={visible ? "eye" : "eye-slash"} size={16} />
			</Button>
		</div>
	);
}
