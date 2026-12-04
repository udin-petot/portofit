import { describe, expect, it } from "vitest";
import { APP_LOAD_DELAY_MS, appLoadTrigger, deferAppScript } from "./defer-app-script";

const shell = [
	'<link rel="modulepreload" fetchpriority="low" href="/assets/vendor-a.js">',
	'<script type="module" fetchpriority="low" crossorigin src="/assets/index-b.js"></script>',
].join("\n");

describe("appLoadTrigger", () => {
	it.each(["harga", "ats-checker"])("starts the app once %s has loaded, since its content needs it", (page) => {
		expect(appLoadTrigger(page)).toBe("load");
	});

	it.each(["home", "templates", "bantuan", "syarat", "privasi", "refund", "lisensi"])(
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

	it("starts on the page's load event, or an earlier interaction, for pages that need the app", () => {
		const html = deferAppScript(shell, "load");

		expect(html).toContain('addEventListener("load",load,{once:true})');
		expect(html).toContain('addEventListener("pointerdown",load');
		expect(html).not.toContain("setTimeout(load");
	});
});
