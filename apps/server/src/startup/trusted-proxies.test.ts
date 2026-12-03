import { afterEach, describe, expect, it, vi } from "vitest";
import { warnIfNoTrustedProxies } from "./trusted-proxies";

describe("warnIfNoTrustedProxies", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("warns in production when no proxy is trusted", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(warnIfNoTrustedProxies("production", [])).toBe(true);
		expect(warn).toHaveBeenCalledOnce();
		expect(warn.mock.calls[0]?.[0]).toContain("TRUSTED_PROXIES is empty");
	});

	it.each([
		["production", ["10.0.1.0/24"]],
		["development", []],
		["test", []],
		[undefined, []],
	])("stays quiet for NODE_ENV=%s with proxies %j", (nodeEnv, proxies) => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(warnIfNoTrustedProxies(nodeEnv, proxies)).toBe(false);
		expect(warn).not.toHaveBeenCalled();
	});
});
