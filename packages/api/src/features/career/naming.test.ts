import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CAREER_PRODUCT_GUIDE } from "./guide";

const source = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

// Decided 2026-12-06: Coach is now Asisten AI. These are the texts the server itself shows or hands to the model; the
// internal codes (credit kind "coach", plan "coach-20") stay as they are.
describe("assistant naming on the server", () => {
	it("tells the user the AI Assistant messages ran out, not Coach messages", () => {
		for (const path of ["../agent/threads.ts", "../billing/service.ts"]) {
			expect(source(path)).not.toContain("Pesan Coach habis");
			expect(source(path)).toContain("Pesan Asisten AI habis. Beli paket Asisten AI untuk melanjutkan.");
		}
	});

	it("names the AI assistant in errors and labels", () => {
		expect(source("./action-proposals.ts")).not.toContain("Ask the coach");
		expect(source("./generate.ts")).not.toContain("to use the coach");
		expect(source("../usage/taxonomy.ts")).not.toContain("Tanya coach");
	});

	it("gives the model the new name in its product map", () => {
		expect(CAREER_PRODUCT_GUIDE).not.toMatch(/\bCoach\b/);
		expect(CAREER_PRODUCT_GUIDE).toContain("Asisten AI (/dashboard/career/asisten)");
	});
});
