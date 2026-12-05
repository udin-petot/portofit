// @vitest-environment happy-dom
import type { Resume } from "@/features/resume/builder/draft";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";
import { applyTemplate, templateCardIds } from "./template-group";
import { useResumeStore } from "@/features/resume/builder/draft";

vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ setQueryData: vi.fn() }) }));
vi.mock("@tanstack/react-router", () => ({ useParams: () => ({}), useBlocker: vi.fn() }));
vi.mock("@reactive-resume/ui/components/toast", () => ({ toast: { add: vi.fn(), close: vi.fn() } }));
vi.mock("@/libs/orpc/client", () => ({
	orpc: { resume: { update: { call: vi.fn(() => new Promise(() => {})) }, patch: { call: vi.fn() } } },
	streamClient: { resume: { updates: { subscribe: vi.fn() } } },
}));

const makeResume = (): Resume => ({
	id: "r1",
	name: "Resume",
	slug: "r1",
	tags: [],
	data: structuredClone(defaultResumeData),
	isLocked: false,
	isPublic: false,
	hasPassword: false,
	createdAt: new Date("2026-05-20T09:00:00.000Z"),
	updatedAt: new Date("2026-05-26T12:00:00.000Z"),
});

describe("applyTemplate", () => {
	beforeAll(() => i18n.loadAndActivate({ locale: "en-US", messages: {} }));
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => {
		useResumeStore.getState().reset();
		vi.clearAllTimers();
		vi.useRealTimers();
	});

	it("brings the template's typefaces and accent, keeps the sizes, and one Undo puts it all back", () => {
		const resume = makeResume();
		resume.data.metadata.template = "bersih";
		resume.data.metadata.typography.body.fontSize = 11;
		useResumeStore.getState().initialize(resume);
		const before = structuredClone(useResumeStore.getState().resume?.data.metadata);

		applyTemplate("timeline");

		const after = useResumeStore.getState().resume?.data.metadata;
		expect(after?.template).toBe("timeline");
		expect(after?.typography.heading.fontFamily).toBe("Lato");
		expect(after?.typography.body.fontFamily).toBe("Lato");
		expect(after?.typography.body.fontSize).toBe(11);
		expect(after?.design.colors.primary).toBe("rgba(15, 118, 110, 1)");

		useResumeStore.getState().undo();

		expect(useResumeStore.getState().resume?.data.metadata).toEqual(before);
	});
});

describe("templateCardIds", () => {
	it("leaves the near-duplicate templates out of Design, new Indonesian templates first", () => {
		const ids = templateCardIds("formal");

		expect(ids).toHaveLength(22);
		expect(ids.slice(0, 6)).toEqual(["formal", "klasik", "tegas", "lugas", "garis", "potret"]);
		expect(ids).not.toContain("swiss");
		expect(ids).not.toContain("rapi");
	});

	it("keeps a hidden template on offer to the resume that already uses it", () => {
		expect(templateCardIds("swiss")).toContain("swiss");
		expect(templateCardIds("swiss")).toHaveLength(23);
	});
});
