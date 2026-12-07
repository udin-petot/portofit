// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_LOAD_DELAY_MS, appLoadTrigger, deferAppScript } from "./defer-app-script";

const shell = [
	'<link rel="modulepreload" fetchpriority="low" href="/assets/vendor-a.js">',
	'<script type="module" fetchpriority="low" crossorigin src="/assets/index-b.js"></script>',
].join("\n");

describe("appLoadTrigger", () => {
	it.each(["harga", "templates"])("starts the app once %s has loaded, since its content needs it", (page) => {
		expect(appLoadTrigger(page)).toBe("load");
	});

	it.each(["home", "bantuan", "syarat", "privasi", "refund", "lisensi"])(
		"keeps the app out of the first load on %s",
		(page) => {
			expect(appLoadTrigger(page)).toBe("interaction");
		},
	);
});

describe("deferAppScript", () => {
	it("waits for the first interaction or the delay by default", () => {
		const html = deferAppScript(shell);

		expect(html).not.toContain('<script type="module"');
		expect(html).not.toContain("modulepreload");
		expect(html).toContain('const src="/assets/index-b.js"');
		expect(html).toContain('addEventListener("pointerdown",load');
		expect(html).toContain(`setTimeout(load,${APP_LOAD_DELAY_MS})`);
	});

	describe("on the landing page", () => {
		const appScripts = () => document.head.querySelectorAll('script[type="module"][src="/assets/index-b.js"]');
		// Runs the loader the build puts in the page, as the browser would.
		const runLoader = () => {
			const loader = /<script>([\s\S]*?)<\/script>/.exec(deferAppScript(shell))?.[1] ?? "";
			new Function(loader)();
		};

		afterEach(() => {
			for (const script of appScripts()) script.remove();
			vi.useRealTimers();
		});

		it("starts the app on the first scroll, as a desktop visitor scrolls with the wheel and never taps", () => {
			vi.useFakeTimers();
			runLoader();
			expect(appScripts()).toHaveLength(0);

			window.dispatchEvent(new Event("scroll"));
			window.dispatchEvent(new Event("scroll"));

			expect(appScripts()).toHaveLength(1);
		});

		it("still starts the app after the delay for a visitor who neither scrolls nor taps", () => {
			vi.useFakeTimers();
			runLoader();

			vi.advanceTimersByTime(APP_LOAD_DELAY_MS);

			expect(appScripts()).toHaveLength(1);
		});

		it("notes a static button press for the app to replay, until the app takes over (A-09)", () => {
			runLoader();
			document.body.innerHTML = '<nav><button type="button"><span>Prepare</span></button></nav>';
			const button = document.querySelector("button") as HTMLButtonElement;

			document.querySelector("span")?.click();
			expect(window.__staticPress?.el).toBe(button);

			delete window.__staticPress;
			window.__appHandoff = true;
			button.click();
			expect(window.__staticPress).toBeUndefined();

			delete window.__appHandoff;
			document.body.innerHTML = "";
		});
	});

	it("starts on the page's load event, or an earlier interaction, for pages that need the app", () => {
		const html = deferAppScript(shell, "load");

		expect(html).toContain('addEventListener("load",load,{once:true})');
		expect(html).toContain('addEventListener("pointerdown",load');
		expect(html).not.toContain("setTimeout(load");
	});
});
