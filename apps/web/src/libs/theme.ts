import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import Cookies from "js-cookie";

/** The appearance the person chose. "system" follows the operating system. */
export type Theme = "light" | "dark" | "system";
/** The appearance actually on screen. */
export type ResolvedTheme = "light" | "dark";

const storageKey = "theme";
const defaultTheme: Theme = "system";

export const systemDarkQuery = "(prefers-color-scheme: dark)";

export const themeMap = {
	light: msg`Light`,
	dark: msg`Dark`,
	system: msg`System`,
} satisfies Record<Theme, MessageDescriptor>;

export function isTheme(theme: string): theme is Theme {
	return theme === "light" || theme === "dark" || theme === "system";
}

export function resolveTheme(theme: Theme, systemPrefersDark: boolean): ResolvedTheme {
	if (theme === "system") return systemPrefersDark ? "dark" : "light";
	return theme;
}

export const getTheme = () => {
	const theme = Cookies.get(storageKey);
	if (!theme || !isTheme(theme)) return defaultTheme;
	return theme;
};

export const setThemeCookie = (theme: Theme) => {
	Cookies.set(storageKey, theme);
};
