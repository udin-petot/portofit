import { describe, expect, it, vi } from "vitest";

vi.mock("@reactive-resume/env/server", () => ({ env: { APP_URL: "https://portofit.example" } }));

const { handleLlms, handleSitemap } = await import("./seo");

describe("discovery documents", () => {
	// The public ATS checker page was removed; neither document may point crawlers or agents at its address.
	it("leave out the removed ATS checker page", async () => {
		const sitemap = await handleSitemap().text();
		const llms = await handleLlms().text();

		expect(sitemap).toContain("<loc>https://portofit.example/harga</loc>");
		expect(sitemap).not.toContain("ats-checker");
		expect(llms).not.toContain("ats-checker");
	});
});
