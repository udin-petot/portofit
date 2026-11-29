import { afterEach, describe, expect, it, vi } from "vitest";
import { getSession } from "./session";

const fetchMock = vi.fn();

vi.stubGlobal("fetch", fetchMock);

const respond = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("getSession", () => {
	afterEach(() => {
		fetchMock.mockReset();
	});

	it("returns session data on a successful fetch", async () => {
		const mockSession = { user: { id: "user-1", name: "Alice" }, session: { id: "sess-1" } };
		fetchMock.mockResolvedValueOnce(respond(mockSession));

		const result = await getSession();
		expect(result).toEqual(mockSession);
		expect(fetchMock).toHaveBeenCalledWith(
			"/api/auth/get-session",
			expect.objectContaining({ credentials: "include" }),
		);
	});

	it("returns null when no session is present", async () => {
		fetchMock.mockResolvedValueOnce(respond(null));

		const result = await getSession();
		expect(result).toBeNull();
	});

	it("returns null when the session is explicitly unauthorized (HTTP 401)", async () => {
		fetchMock.mockResolvedValueOnce(respond({ message: "Unauthorized" }, 401));

		const result = await getSession();
		expect(result).toBeNull();
	});

	it("throws with the server message on rate-limited responses (HTTP 429)", async () => {
		fetchMock.mockResolvedValueOnce(respond({ message: "Too many requests. Please try again later." }, 429));

		await expect(getSession()).rejects.toThrow("Too many requests. Please try again later.");
	});

	it("throws with the server message on server errors (HTTP 500)", async () => {
		fetchMock.mockResolvedValueOnce(respond({ message: "Internal server error" }, 500));

		await expect(getSession()).rejects.toThrow("Internal server error");
	});

	it("throws on transient network errors", async () => {
		fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

		await expect(getSession()).rejects.toThrow("Failed to fetch");
	});
});
