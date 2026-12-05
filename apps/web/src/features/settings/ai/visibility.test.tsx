// @vitest-environment happy-dom
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { canOpenAiSettings, isAiManaged, useAiSettingsVisible } from "./visibility";

const context = vi.hoisted(() => ({
	session: null as unknown,
	providers: undefined as unknown,
	enabled: [] as unknown[],
}));

vi.mock("@tanstack/react-router", () => ({ useRouteContext: () => ({ session: context.session }) }));
vi.mock("@tanstack/react-query", () => ({
	useQuery: (options: { enabled?: boolean }) => {
		context.enabled.push(options.enabled);
		return { data: options.enabled === false ? undefined : context.providers };
	},
}));
vi.mock("@/libs/orpc/client", () => ({
	orpc: { aiProviders: { list: { queryOptions: () => ({ queryKey: ["aiProviders", "list"] }) } } },
}));

const admin = { user: { role: "admin" } };
const member = { user: { role: "user" } };
const managed = [{ managed: true }];
const personal = [{ managed: false }];

describe("canOpenAiSettings", () => {
	it("keeps members out while PortoFit manages the AI", async () => {
		expect(await canOpenAiSettings(member, async () => managed)).toBe(false);
	});

	it("lets members in when they have to connect their own provider", async () => {
		expect(await canOpenAiSettings(member, async () => personal)).toBe(true);
		expect(await canOpenAiSettings(member, async () => [])).toBe(true);
	});

	it("keeps members out when the provider list can't be read", async () => {
		expect(await canOpenAiSettings(member, async () => Promise.reject(new Error("offline")))).toBe(false);
	});

	it("always lets admins in, without loading anything", async () => {
		const load = vi.fn(async () => managed);
		expect(await canOpenAiSettings(admin, load)).toBe(true);
		expect(load).not.toHaveBeenCalled();
	});
});

describe("useAiSettingsVisible", () => {
	beforeEach(() => {
		context.enabled = [];
		context.providers = undefined;
	});

	it("hides the entry from members while the AI is managed, and until the list has loaded", () => {
		context.session = member;
		const { result, rerender } = renderHook(() => useAiSettingsVisible());
		expect(result.current).toBe(false);

		context.providers = managed;
		rerender();
		expect(result.current).toBe(false);

		context.providers = personal;
		rerender();
		expect(result.current).toBe(true);
	});

	it("shows the entry to admins without asking for the provider list", () => {
		context.session = admin;
		const { result } = renderHook(() => useAiSettingsVisible());
		expect(result.current).toBe(true);
		expect(context.enabled).toEqual([false]);
	});
});

describe("isAiManaged", () => {
	it("is true only when one of the providers is PortoFit's own", () => {
		expect(isAiManaged(managed)).toBe(true);
		expect(isAiManaged([...personal, ...managed])).toBe(true);
		expect(isAiManaged(personal)).toBe(false);
		expect(isAiManaged([])).toBe(false);
	});
});
