/**
 * Build-time helpers for the prerendered marketing pages (see `prerenderPages` in apps/web/vite.config.ts).
 *
 * Marketing pages keep the React app out of the first load. The landing page waits for the first interaction or
 * eight seconds: a small vanilla engine drives its scroll story, and hydrating the 64-route app before that cost ~3 s
 * of blocking time on a throttled phone; the prerendered page itself scores in the 90s. The first scroll counts as an
 * interaction: the heavier scenes only render once the app runs, and a desktop visitor who scrolls with the wheel or
 * trackpad never taps, so they reached those scenes empty for up to eight seconds.
 *
 * Pages whose content only exists once the app runs cannot wait that long. Prices come from the server, so a visitor who
 * only scrolled saw "Loading plans…" for eight seconds, and the template gallery's layout chips do nothing in static
 * HTML, so a first tap on one was swallowed. Those pages start the app as soon as the page has loaded, after the stylesheet and
 * fonts have painted it, or on an earlier first interaction.
 */
export type AppLoadTrigger = "interaction" | "load";

const PAGES_THAT_NEED_THE_APP = new Set(["harga", "templates"]);

export const APP_LOAD_DELAY_MS = 8000;

/** When a prerendered page starts the app. */
export function appLoadTrigger(page: string): AppLoadTrigger {
	return PAGES_THAT_NEED_THE_APP.has(page) ? "load" : "interaction";
}

/**
 * Replaces the app's module script with a loader that starts it on the first interaction, or on `trigger`. Until the
 * app takes over, it also notes the last static button pressed, which does nothing yet; the app replays it (A-09).
 */
export function deferAppScript(html: string, trigger: AppLoadTrigger = "interaction") {
	const start =
		trigger === "load"
			? `document.readyState==="complete"?load():addEventListener("load",load,{once:true})`
			: `setTimeout(load,${APP_LOAD_DELAY_MS})`;

	return html
		.replace(/<link rel="modulepreload"[^>]*>\s*/g, "")
		.replace(
			/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
			(_match, src: string) =>
				`<script>(()=>{const src="${src}";let loading=false;const load=()=>{if(loading)return;loading=true;const s=document.createElement("script");s.type="module";s.src=src;document.head.append(s)};addEventListener("pointerdown",load,{once:true,passive:true});addEventListener("scroll",load,{once:true,passive:true});addEventListener("keydown",load,{once:true});addEventListener("click",e=>{const b=e.target instanceof Element&&e.target.closest("button");if(b&&!window.__appHandoff)window.__staticPress={el:b,at:Date.now()}},true);${start}})()</script>`,
		);
}
