import type { ReactNode } from "react";
import { useLingui } from "@lingui/react/macro";
import { UiLabelsProvider } from "@reactive-resume/ui/hooks/use-ui-labels";

type TranslatedUiLabelsProps = { children: ReactNode };

/** The shared components' own words, such as a close button's name, in the reader's language. */
export function TranslatedUiLabels({ children }: TranslatedUiLabelsProps) {
	const { t } = useLingui();
	return <UiLabelsProvider value={{ close: t`Close` }}>{children}</UiLabelsProvider>;
}
