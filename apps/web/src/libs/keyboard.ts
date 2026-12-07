import type { KeyboardEvent } from "react";

/**
 * True while an IME (Japanese, Chinese, Korean input) is composing. The Enter that confirms a conversion must not also
 * submit. Safari reports that Enter after `compositionend` with `isComposing` false but `keyCode` 229.
 */
export const isImeComposing = (event: KeyboardEvent) => event.nativeEvent.isComposing || event.keyCode === 229;

type Platform = "mac" | "windows" | "linux";

/**
 * The shortcut labels in the reader's own keys (D-21): Mac symbols on a Mac, Ctrl and Alt spelled out elsewhere.
 * Pass `detectPlatform()` from `@tanstack/react-hotkeys`, the same detection that resolves `Mod` for the bindings.
 */
export function keyHints(platform: Platform) {
	return platform === "mac"
		? { palette: "⌘K", paletteAria: "Meta+K", reorder: "⌥↑↓" }
		: { palette: "Ctrl K", paletteAria: "Control+K", reorder: "Alt+↑↓" };
}
