import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const self = fileURLToPath(import.meta.url);
const root = fileURLToPath(new URL(".", import.meta.url));

/** Source files under src that still name the WebMCP API or its hooks, except this test, which has to. */
function webMcpSources() {
	return readdirSync(root, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
		.map((entry) => join(entry.parentPath, entry.name))
		.filter((file) => file !== self && /modelContext|webmcp/i.test(readFileSync(file, "utf8")))
		.map((file) => file.slice(root.length).replaceAll("\\", "/"));
}

describe("WebMCP", () => {
	// PortoFit dropped every MCP surface, the in-browser WebMCP tools included: nothing in the app should
	// register tools with a browser agent any more.
	it("is not registered anywhere in the web app", () => {
		expect(webMcpSources()).toEqual([]);
	});
});
