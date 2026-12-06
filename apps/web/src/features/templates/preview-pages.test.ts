import { describe, expect, it } from "vitest";
import { listedTemplates } from "@reactive-resume/schema/templates";
import { previewPageCounts } from "./preview-pages";

describe("previewPageCounts", () => {
	// The sample used to spill a line or a section onto a second page on most one-column templates (Klasik: page 2 was
	// only "Inggris / Menengah"), so the preview showed a near-empty page. The sample is sized to one page instead.
	it("fits the sample on one page for every listed template", () => {
		const spilled = listedTemplates.filter((template) => previewPageCounts[template] !== 1);

		expect(spilled).toEqual([]);
	});
});
