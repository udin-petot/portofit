import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repo = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const read = (path: string) => readFileSync(repo(path), "utf8");

describe("the retired MCP server", () => {
	// PortoFit stopped serving /mcp; these packages, routes and proxies only kept dead code alive.
	it("has no packages left", () => {
		expect(["packages/mcp", "packages/dsh-plugin", "tooling/mcp"].filter((path) => existsSync(repo(path)))).toEqual([]);
	});

	it("is not a server dependency", () => {
		expect(read("apps/server/package.json")).not.toContain("@reactive-resume/mcp");
	});

	it("is not routed by any deployment or the dev proxy", () => {
		for (const file of ["vercel.json", "wrangler.jsonc", "apps/web/vite.config.ts", "Dockerfile.dev", "knip.json"])
			expect(read(file), file).not.toMatch(/["/]mcp\b|packages\/(mcp|dsh-plugin)/);
	});
});
