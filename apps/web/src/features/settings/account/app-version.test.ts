import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("__APP_VERSION__ in the web app", () => {
	// The server still defines it, but nothing under apps/web reads it since the version badge moved.
	// Keeping the define and the ambient declaration invites someone to rely on a global the app no
	// longer needs, and the define is a build-wide substitution that then has no reader.
	it("is not read anywhere under src", () => {
		const sources = read("../../../main.tsx") + read("../../../router.tsx");
		expect(sources).not.toContain("__APP_VERSION__");
	});

	it("is no longer declared for the web app", () => {
		expect(read("../../../../vite-env.d.ts")).not.toContain("__APP_VERSION__");
	});

	it("is no longer substituted by the web build", () => {
		const config = read("../../../../vite.config.ts");
		expect(config).not.toContain("__APP_VERSION__");
		expect(config).not.toContain("appVersion");
	});
});
