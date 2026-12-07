import { describe, expect, it } from "vitest";
import { keyHints } from "./keyboard";

// D-21: the hints showed Mac keys (⌘K, ⌥↑↓) to everyone, though most readers here are on Windows or Android, where
// the same shortcuts are Ctrl+K and Alt with the arrows.
describe("keyHints", () => {
	it("shows Mac symbols on a Mac", () => {
		expect(keyHints("mac")).toEqual({ palette: "⌘K", paletteAria: "Meta+K", reorder: "⌥↑↓" });
	});

	it("spells the keys out elsewhere", () => {
		const expected = { palette: "Ctrl K", paletteAria: "Control+K", reorder: "Alt+↑↓" };
		expect(keyHints("windows")).toEqual(expected);
		expect(keyHints("linux")).toEqual(expected);
	});
});
