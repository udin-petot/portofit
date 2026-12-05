import { expect, test } from "../fixtures/test";

// Prepare and Remember draw the product on paper. Under a dark room the paper turns warm grey, so ink tuned for white
// paper lost contrast there; every text a visitor can read in those scenes should reach WCAG AA in both themes.
type Failure = { text: string; size: number; ratio: number };

const scenes = { prepare: "2", remember: "7" } as const;

for (const colorScheme of ["light", "dark"] as const) {
	test.describe(`landing contrast, ${colorScheme} theme`, () => {
		test.use({ colorScheme, reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });

		for (const [name, scene] of Object.entries(scenes)) {
			test(`${name} text reaches AA`, async ({ page }) => {
				await page.goto("/");
				const section = page.locator(`[data-scene="${scene}"]`);
				await section.scrollIntoViewIfNeeded();
				// Reduced motion renders the end state; wait for the scroll engine to write it.
				await expect(section).toHaveCSS("--p", "1");

				const failures = await section.evaluate((root): Failure[] => {
					const canvas = document.createElement("canvas");
					canvas.width = canvas.height = 1;
					const context = canvas.getContext("2d", { willReadFrequently: true });
					if (!context) return [];
					const rgba = (color: string) => {
						context.clearRect(0, 0, 1, 1);
						context.fillStyle = "#000";
						context.fillStyle = color;
						context.fillRect(0, 0, 1, 1);
						const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
						return [r, g, b, a / 255] as const;
					};
					const channel = (value: number) => {
						const c = value / 255;
						return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
					};
					const luminance = ([r, g, b]: readonly number[]) =>
						0.2126 * channel(r ?? 0) + 0.7152 * channel(g ?? 0) + 0.0722 * channel(b ?? 0);
					const blend = (fg: readonly number[], bg: readonly number[], alpha: number) =>
						fg.slice(0, 3).map((c, i) => c * alpha + (bg[i] ?? 0) * (1 - alpha));

					const page = rgba(getComputedStyle(document.body).backgroundColor);
					const backdrop = (element: Element) => {
						const layers = [];
						for (let node: Element | null = element; node; node = node.parentElement) {
							const color = rgba(getComputedStyle(node).backgroundColor);
							if (color[3] > 0) layers.push(color);
							if (color[3] >= 1) break;
						}
						let color: number[] = page.slice(0, 3);
						for (const layer of layers.reverse()) color = blend(layer, color, layer[3]);
						return color;
					};

					const failures: Failure[] = [];
					for (const element of root.querySelectorAll("*")) {
						if (element.closest("[aria-hidden=true]")) continue;
						const text = [...element.childNodes]
							.filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
							.map((node) => node.textContent?.trim())
							.join(" ");
						if (!text || !element.getBoundingClientRect().width) continue;
						const style = getComputedStyle(element);
						if (style.visibility === "hidden") continue;
						let opacity = 1;
						for (let node: Element | null = element; node && node !== document.body; node = node.parentElement)
							opacity *= Number(getComputedStyle(node).opacity);
						if (opacity < 0.05) continue;

						const foreground = rgba(style.color);
						const background = backdrop(element);
						const shown = blend(foreground, background, foreground[3] * opacity);
						const [light, dark] = [luminance(shown), luminance(background)].sort((a, b) => b - a);
						const ratio = ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
						const size = Number.parseFloat(style.fontSize);
						const large = size >= 24 || (Number(style.fontWeight) >= 700 && size >= 18.66);
						if (ratio < (large ? 3 : 4.5))
							failures.push({ text: text.slice(0, 40), size, ratio: Math.round(ratio * 100) / 100 });
					}
					return failures;
				});

				expect(failures).toEqual([]);
			});
		}
	});
}
