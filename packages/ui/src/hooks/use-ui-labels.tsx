import { createContext, use } from "react";

export type UiLabels = { close: string };

const UiLabelsContext = createContext<UiLabels>({ close: "Close" });

/** Gives the shared components the words they say themselves, such as a close button's name, in the app's language. */
export const UiLabelsProvider = UiLabelsContext.Provider;

export function useUiLabels(): UiLabels {
	return use(UiLabelsContext);
}
