import { describe, expect, it } from "vitest";
import { listedTemplates } from "@reactive-resume/schema/templates";
import { getTemplatesMeta } from "./seo";

describe("template gallery metadata", () => {
	it("is Indonesian, like the page it describes", () => {
		const meta = getTemplatesMeta();

		expect(meta.title).toBe("Template resume — PortoFit");
		expect(meta.description).toContain(`Semua ${listedTemplates.length} template resume`);
		expect(meta.description).not.toContain("resume templates in one place");
	});
});
