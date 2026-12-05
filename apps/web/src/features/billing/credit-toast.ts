import { t } from "@lingui/core/macro";
import { toast } from "@reactive-resume/ui/components/toast";

/**
 * A paid action needs an application credit the account does not have. Says what the action needs and offers the buy
 * page, as information, not an error: a new account never had a credit, so "out of credits" would be wrong.
 */
export function showApplicationCreditNeeded(description: string, onBuy: () => void) {
	toast.add({ description, actionProps: { children: t`Buy a credit`, onClick: onBuy } });
}
