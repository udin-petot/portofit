/**
 * Carries a visitor's place across the switch from a prerendered marketing page to the live app (A-09).
 *
 * The app renders the live page in place of the static one (see main.tsx), which throws the static elements away: the
 * element a keyboard visitor had reached lost focus, and a button pressed before the app ran (the press that started
 * it) did nothing, since static buttons have no handlers. Both are found again in the live page by tag, label and
 * position among elements with that label, which prerender and live page share.
 */

type ElementKey = { tag: string; label: string; index: number };

/** A press made before the app ran, recorded by the page's app loader (see deferAppScript). */
export type StaticPress = { el: Element; at: number };

declare global {
	interface Window {
		__staticPress?: StaticPress;
		__appHandoff?: boolean;
	}
}

/** A press older than this is not replayed: the visitor has likely moved on. */
export const PRESS_REPLAY_MS = 5000;
const FIND_FRAMES = 60;

const labelOf = (element: Element) =>
	(element.getAttribute("aria-label") ?? element.textContent ?? "").replace(/\s+/g, " ").trim();

const sameKind = (root: Element, tag: string, label: string) =>
	Array.from(root.getElementsByTagName(tag)).filter((candidate) => labelOf(candidate) === label);

export function keyOf(root: Element, element: Element): ElementKey | null {
	if (element === root || !root.contains(element)) return null;
	const label = labelOf(element);
	return { tag: element.tagName, label, index: sameKind(root, element.tagName, label).indexOf(element) };
}

export function findByKey(root: Element, key: ElementKey): HTMLElement | null {
	const match = sameKind(root, key.tag, key.label)[key.index];
	return match instanceof HTMLElement ? match : null;
}

/** A static button whose press can be replayed: not one that submits a form, which the browser already handled. */
const replayable = (element: Element) =>
	element instanceof HTMLButtonElement && !(element.type === "submit" && element.form);

/**
 * Call just before the app renders into a `root` holding a prerendered page. Once the static page has been replaced,
 * focus returns to the element that had it (if focus was dropped), then a recent press on a static button is replayed.
 */
export function handOffStaticPage(root: HTMLElement, now = Date.now()) {
	const press = window.__staticPress;
	window.__appHandoff = true;
	delete window.__staticPress;

	const marker = root.firstChild;
	const active = document.activeElement;
	let focus = active ? keyOf(root, active) : null;
	const pressed = press && now - press.at < PRESS_REPLAY_MS && replayable(press.el) ? keyOf(root, press.el) : null;
	if (!marker || (!focus && !pressed)) return;

	// The visitor may keep tabbing through the static page while the route loads.
	const track = (event: FocusEvent) => {
		if (event.target instanceof Element && root.contains(event.target)) focus = keyOf(root, event.target);
	};
	document.addEventListener("focusin", track);

	const finish = (target: HTMLElement | null | undefined, button: HTMLElement | null | undefined) => {
		const dropped = document.activeElement === null || document.activeElement === document.body;
		if (target && dropped) target.focus({ preventScroll: true });
		if (button) {
			button.focus({ preventScroll: true });
			button.click();
		}
	};

	const restore = (frames: number) => {
		const target = focus && findByKey(root, focus);
		const button = pressed && findByKey(root, pressed);
		if ((focus && !target) || (pressed && !button)) {
			if (frames > 0) requestAnimationFrame(() => restore(frames - 1));
			else finish(target, button);
			return;
		}
		finish(target, button);
	};

	const observer = new MutationObserver(() => {
		if (marker.isConnected) return;
		observer.disconnect();
		document.removeEventListener("focusin", track);
		restore(FIND_FRAMES);
	});
	observer.observe(root, { childList: true });
}
