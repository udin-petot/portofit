// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { findByKey, handOffStaticPage, keyOf, PRESS_REPLAY_MS } from "./static-handoff";

const page = (label: string) =>
	`<a href="#main">Skip to content</a><nav><button type="button">Tailor</button><button type="button">${label}</button></nav>`;

/** Renders the static page into #app, then returns a function that swaps in a fresh copy, as the app's first render does. */
const mount = (label = "Prepare") => {
	document.body.innerHTML = `<div id="app">${page(label)}</div>`;
	const root = document.getElementById("app") as HTMLElement;
	return {
		root,
		replace: (onPress?: () => void) => {
			const live = document.createElement("div");
			live.innerHTML = page(label);
			if (onPress) live.querySelectorAll("button")[1]?.addEventListener("click", onPress);
			root.replaceChildren(...live.childNodes);
		},
	};
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

afterEach(() => {
	delete window.__staticPress;
	delete window.__appHandoff;
	document.body.innerHTML = "";
});

describe("element keys", () => {
	it("finds the same element in a fresh copy of the page", () => {
		const { root, replace } = mount();
		const key = keyOf(root, root.querySelectorAll("button")[1] as Element);
		replace();
		expect(findByKey(root, key ?? { tag: "", label: "", index: 0 })).toBe(root.querySelectorAll("button")[1]);
	});
});

describe("handOffStaticPage", () => {
	it("returns focus to the element a visitor had reached once the static page is replaced", async () => {
		const { root, replace } = mount();
		root.querySelector("a")?.focus();
		handOffStaticPage(root);
		replace();
		await settle();
		expect(document.activeElement).toBe(root.querySelector("a"));
	});

	it("replays a recent press on a static button in the live page", async () => {
		const { root, replace } = mount();
		const press = vi.fn();
		window.__staticPress = { el: root.querySelectorAll("button")[1] as Element, at: Date.now() };
		handOffStaticPage(root);
		replace(press);
		await settle();
		expect(press).toHaveBeenCalledOnce();
		expect(window.__appHandoff).toBe(true);
	});

	it("drops a press older than the replay window", async () => {
		const { root, replace } = mount();
		const press = vi.fn();
		window.__staticPress = { el: root.querySelectorAll("button")[1] as Element, at: Date.now() - PRESS_REPLAY_MS - 1 };
		handOffStaticPage(root);
		replace(press);
		await settle();
		expect(press).not.toHaveBeenCalled();
	});

	it("never replays a form's submit button, which the browser has already sent", async () => {
		document.body.innerHTML = '<div id="app"><form><button>Send</button></form></div>';
		const root = document.getElementById("app") as HTMLElement;
		window.__staticPress = { el: root.querySelector("button") as Element, at: Date.now() };
		const press = vi.fn();
		handOffStaticPage(root);
		const live = document.createElement("form");
		live.innerHTML = "<button>Send</button>";
		live.querySelector("button")?.addEventListener("click", (event) => {
			event.preventDefault();
			press();
		});
		root.replaceChildren(live);
		await settle();
		expect(press).not.toHaveBeenCalled();
	});
});
