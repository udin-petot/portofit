import { describe, expect, it } from "vitest";
// @boundaries-ignore the build config sits beside src; this checks which imports it leaves out of the bundle
import { shouldExternalizeThirdParty } from "../tsdown.config";

describe("shouldExternalizeThirdParty", () => {
	it.each([
		["a resolved Linux path", "/home/runner/work/portofit/packages/env/src/server.ts"],
		["a resolved Windows path", "C:\\Users\\dev\\portofit\\packages\\env\\src\\server.ts"],
		["a resolved Windows path with forward slashes", "D:/repo/apps/server/src/startup/checks.ts"],
		["a relative import", "./startup/checks"],
		["a workspace package", "@reactive-resume/env/server"],
		["a CommonJS package bundled for Vercel", "ioredis"],
	])("bundles %s", (_, id) => {
		expect(shouldExternalizeThirdParty(id)).toBe(false);
	});

	it.each([["hono"], ["@hono/node-server"], ["pg"]])("leaves the third-party package %s external", (id) => {
		expect(shouldExternalizeThirdParty(id)).toBe(true);
	});
});
