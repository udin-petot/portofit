import { describe, expect, it } from "vitest";
import { indonesianSampleResumeData } from "@reactive-resume/schema/resume/sample-id";

describe("preview sample", () => {
	it("memakai locale Indonesia", () => {
		expect(indonesianSampleResumeData.metadata.page.locale).toBe("id-ID");
	});
});
