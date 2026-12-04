// @vitest-environment happy-dom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NearGate } from "./near-gate";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

it("keeps the scene out until it comes within a viewport, then mounts it once", () => {
	let fire: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
	const disconnect = vi.fn();
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
				fire = callback;
			}
			observe() {}
			disconnect = disconnect;
		},
	);

	render(<NearGate>scene</NearGate>);
	expect(screen.queryByText("scene")).not.toBeInTheDocument();

	act(() => fire?.([{ isIntersecting: false }]));
	expect(screen.queryByText("scene")).not.toBeInTheDocument();

	act(() => fire?.([{ isIntersecting: true }]));
	expect(screen.getByText("scene")).toBeInTheDocument();
	expect(disconnect).toHaveBeenCalled();
});

it("shows the scene straight away where the browser has no IntersectionObserver", () => {
	vi.stubGlobal("IntersectionObserver", undefined);

	render(<NearGate>scene</NearGate>);

	expect(screen.getByText("scene")).toBeInTheDocument();
});
