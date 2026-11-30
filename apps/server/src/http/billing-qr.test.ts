import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	authentication: null as { user: { id: string }; permissions: string[] } | null,
	qrPathForUser: vi.fn(),
	read: vi.fn(),
}));

vi.mock("@reactive-resume/api/context", () => ({
	resolveAuthenticationFromRequestHeaders: async () => mocks.authentication,
}));

vi.mock("@reactive-resume/api/features/billing/service", () => ({
	billingService: { qrPathForUser: mocks.qrPathForUser },
}));

vi.mock("@reactive-resume/api/features/storage", () => ({
	getStorageService: () => ({ read: mocks.read }),
}));

const { handleBillingQr } = await import("./billing-qr");

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function request(): Request {
	return new Request("http://localhost/api/billing/qr/order-1");
}

beforeEach(() => {
	mocks.authentication = { user: { id: "user-1" }, permissions: ["read"] };
	mocks.qrPathForUser.mockReset().mockResolvedValue("uploads/user-1/billing/qr-order-1.png");
	mocks.read.mockReset().mockResolvedValue({ data: PNG, size: PNG.byteLength, contentType: "image/png" });
});

describe("gambar QR pesanan", () => {
	it("mengirim PNG tanpa cache untuk pemilik pesanan", async () => {
		const response = await handleBillingQr(request(), "order-1");

		expect(response.status).toBe(200);
		expect(response.headers.get("content-type")).toBe("image/png");
		expect(response.headers.get("cache-control")).toBe("private, no-store");
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
		expect(mocks.qrPathForUser).toHaveBeenCalledExactlyOnceWith("user-1", "order-1");
	});

	it("menjawab 404 tanpa sesi, tanpa menyentuh pesanan", async () => {
		mocks.authentication = null;

		const response = await handleBillingQr(request(), "order-1");

		expect(response.status).toBe(404);
		expect(mocks.qrPathForUser).not.toHaveBeenCalled();
	});

	it("menjawab 404 saat pesanan bukan miliknya atau sudah tidak bisa dibayar", async () => {
		mocks.qrPathForUser.mockResolvedValue(null);

		const response = await handleBillingQr(request(), "order-1");

		expect(response.status).toBe(404);
		expect(mocks.read).not.toHaveBeenCalled();
	});

	it("menjawab 404 saat gambarnya sudah tidak ada di storage", async () => {
		mocks.read.mockResolvedValue(null);

		expect((await handleBillingQr(request(), "order-1")).status).toBe(404);
	});
});
