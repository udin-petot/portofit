import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const self = fileURLToPath(import.meta.url);

/** Source files under a folder that mention the global, except this test, which has to name it. */
function sourcesUnder(path: string) {
	return readdirSync(fileURLToPath(new URL(path, import.meta.url)), { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
		.map((entry) => join(entry.parentPath, entry.name))
		.filter((file) => file !== self && readFileSync(file, "utf8").includes("__APP_VERSION__"));
}

describe("__APP_VERSION__ in the web app", () => {
	// The server still defines it, but nothing under apps/web reads it since the version badge moved.
	// Keeping the define and the ambient declaration invites someone to rely on a global the app no
	// longer needs, and the define is a build-wide substitution that then has no reader.
	it("is not read anywhere under src, nor in the shared UI package", () => {
		expect(sourcesUnder("../../../")).toEqual([]);
		expect(sourcesUnder("../../../../../../packages/ui/src/")).toEqual([]);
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
