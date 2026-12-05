import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const webSrc = fileURLToPath(new URL("..", import.meta.url));
const uiSrc = fileURLToPath(new URL("../../../../packages/ui/src", import.meta.url));

const files = (root: string, extensions: string[]) =>
	readdirSync(root, { recursive: true, encoding: "utf8" })
		.filter((file) => extensions.some((extension) => file.endsWith(extension)) && !file.includes("node_modules"))
		.map((file) => join(root, file));

const defined = new Set(
	[...files(uiSrc, [".css"]), ...files(webSrc, [".css"])].flatMap((file) =>
		[...readFileSync(file, "utf8").matchAll(/--color-([a-z0-9-]+):/g)].map((match) => match[1]),
	),
);

// Utilities in the theme's own colour names. Tailwind drops a class whose colour is not defined, without a warning, so a
// typo leaves the element in its inherited colour: a check mark grey on green, for one.
const themeColor =
	/\b(?:text|bg|border|ring|fill|stroke|outline|decoration|divide)-((?:accent|ink|danger|warn|info|stage|on)[a-z0-9-]*)/g;

describe("theme colour utilities", () => {
	it("only name colours the theme defines", () => {
		const missing = [...files(webSrc, [".tsx", ".ts"]), ...files(uiSrc, [".tsx", ".ts"])]
			.filter((file) => !file.endsWith(".test.ts") && !file.endsWith(".test.tsx"))
			.flatMap((file) =>
				[...readFileSync(file, "utf8").matchAll(themeColor)]
					.filter((match) => !defined.has(match[1] ?? ""))
					.map((match) => `${file.slice(file.indexOf("src"))}: ${match[0]}`),
			);
		expect(missing).toEqual([]);
	});
});
