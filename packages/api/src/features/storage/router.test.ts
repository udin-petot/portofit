import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProcedureClient } from "@orpc/server";

const mocks = vi.hoisted(() => ({
	uploadFile: vi.fn(),
	processImageForUpload: vi.fn(),
	limit: vi.fn(),
}));

vi.mock("@reactive-resume/auth/config", () => ({ auth: { api: {} }, verifyOAuthToken: vi.fn() }));
vi.mock("@reactive-resume/db/client", () => ({ db: {} }));
vi.mock("@reactive-resume/env/server", () => ({
	env: { APP_URL: "https://resume.test", STORAGE_BACKEND: "local", LOCAL_STORAGE_PATH: "/tmp/test-storage" },
}));
vi.mock("../../redis", () => ({ createRateLimiter: () => ({ limit: mocks.limit }) }));
vi.mock("@reactive-resume/db/redis", () => ({ getRedis: vi.fn(), redisKey: (...parts: string[]) => parts.join(":") }));
vi.mock("./service", async () => {
	const actual = await vi.importActual<typeof import("./service")>("./service");
	return {
		...actual,
		uploadFile: mocks.uploadFile,
		processImageForUpload: mocks.processImageForUpload,
		getStorageService: () => ({ delete: vi.fn(), read: vi.fn(), write: vi.fn() }),
	};
});

const { storageRouter } = await import("./router");

const context = {
	locale: "en-US" as const,
	reqHeaders: new Headers(),
	authentication: {
		user: {
			id: "user-1",
			name: "User",
			email: "user@example.test",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
			role: "user" as const,
		},
		method: "session" as const,
		permissions: ["read", "write"] as const,
	},
};

const upload = (file: File) => createProcedureClient(storageRouter.uploadFile, { context: context as never })(file);

beforeEach(() => {
	mocks.uploadFile
		.mockReset()
		.mockResolvedValue({ key: "uploads/user-1/agent/file.pdf", url: "https://resume.test/f" });
	mocks.processImageForUpload.mockReset().mockResolvedValue({ data: new Uint8Array([1]), contentType: "image/jpeg" });
	mocks.limit.mockReset().mockResolvedValue({ success: true, limit: 20, remaining: 19, reset: Date.now() });
});

describe("storageUpload type allowlist", () => {
	it.each([
		["text/html", "<script>alert(1)</script>"],
		["image/svg+xml", "<svg xmlns='http://www.w3.org/2000/svg'></svg>"],
		["application/zip", "PK\u0003\u0004"],
		["application/octet-stream", "\u0000\u0001\u0002"],
	])("rejects %s before it reaches storage", async (type, body) => {
		await expect(upload(new File([body], "payload", { type }))).rejects.toMatchObject({ status: 400 });
		expect(mocks.uploadFile).not.toHaveBeenCalled();
	});

	it("still accepts a PDF and a JPEG", async () => {
		await upload(new File(["%PDF-1.7\n"], "cv.pdf", { type: "application/pdf" }));
		await upload(new File(["\u00ff\u00d8\u00ff"], "photo.jpg", { type: "image/jpeg" }));

		expect(mocks.uploadFile).toHaveBeenCalledTimes(2);
	});

	it("rejects a file that claims to be a PDF but is not", async () => {
		await expect(
			upload(new File(["<html>not a pdf</html>"], "cv.pdf", { type: "application/pdf" })),
		).rejects.toMatchObject({ status: 400 });
		expect(mocks.uploadFile).not.toHaveBeenCalled();
	});
});
