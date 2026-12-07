import { describe, expect, it } from "vitest";
import { uploadRejection } from "./upload-policy";

describe("uploadRejection", () => {
	it.each(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"])("accepts %s", (contentType) => {
		expect(uploadRejection({ contentType, size: 1024 })).toBeNull();
	});

	it.each([
		"text/html",
		"image/svg+xml",
		"application/zip",
		"application/octet-stream",
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
		"",
	])("rejects %s", (contentType) => {
		expect(uploadRejection({ contentType, size: 1024 })).not.toBeNull();
	});

	it("caps every accepted type at the endpoint's 10 MB limit", () => {
		const tenMb = 10 * 1024 * 1024;
		expect(uploadRejection({ contentType: "image/jpeg", size: tenMb })).toBeNull();
		expect(uploadRejection({ contentType: "image/png", size: tenMb })).toBeNull();
		expect(uploadRejection({ contentType: "application/pdf", size: tenMb })).toBeNull();
		expect(uploadRejection({ contentType: "image/jpeg", size: tenMb + 1 })).not.toBeNull();
		expect(uploadRejection({ contentType: "application/pdf", size: tenMb + 1 })).not.toBeNull();
	});
});
