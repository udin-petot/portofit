import { beforeEach, describe, expect, it, vi } from "vitest";
import { call } from "@orpc/server";
import { APICallError, generateText, RetryError } from "ai";
import { z } from "zod";
import { letterDraftSystemPrompt } from "@reactive-resume/ai/prompts";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";

vi.mock("ai", async (importOriginal) => ({
	...(await importOriginal<typeof import("ai")>()),
	generateText: vi.fn(),
}));
vi.mock("../../context", async () => ({ protectedProcedure: (await import("@orpc/server")).os }));
vi.mock("../../middleware/rate-limit", () => ({ aiRequestRateLimit: ({ next }: { next: () => unknown }) => next() }));
vi.mock("../ai/service", () => ({ getModel: vi.fn(), getModelWithFallback: vi.fn() }));
vi.mock("../quota/service", () => ({ quotaService: { consume: vi.fn(), release: vi.fn() } }));
vi.mock("../billing/service", () => ({ billingService: { consumeCredit: vi.fn(), refundCredit: vi.fn() } }));
vi.mock("../ai-providers/service", () => ({ aiProvidersService: { getDefaultRunnable: vi.fn() } }));
vi.mock("../resume/service", () => ({ resumeService: { getById: vi.fn(), create: vi.fn() } }));
vi.mock("../cover-letters/service", () => ({ coverLetterService: { create: vi.fn() } }));
vi.mock("../web-access/credentials", () => ({ webAccessService: { resolve: vi.fn().mockResolvedValue(null) } }));
vi.mock("./posting", async (importOriginal) => ({
	...(await importOriginal<typeof import("./posting")>()),
	fetchJobPosting: vi.fn(),
}));
vi.mock("./service", () => ({
	applicationService: { getById: vi.fn(), setAiResult: vi.fn(), update: vi.fn(), addNote: vi.fn() },
}));

const { aiRouter, generateJson, generatePlainText } = await import("./ai");
const { aiProvidersService } = await import("../ai-providers/service");
const { fetchJobPosting } = await import("./posting");
const { quotaService } = await import("../quota/service");
const { applicationService } = await import("./service");
const { resumeService } = await import("../resume/service");
const { billingService } = await import("../billing/service");
const { coverLetterService } = await import("../cover-letters/service");

describe("copilot provider-failure translation", () => {
	const schema = z.object({ summary: z.string() });

	beforeEach(() => {
		vi.mocked(generateText).mockReset();
	});

	it("translates APICallError provider failures to BAD_GATEWAY in generateJson", async () => {
		vi.mocked(generateText).mockRejectedValue(
			new APICallError({
				message: "Model not found",
				url: "https://api.openai.com/v1/chat/completions",
				requestBodyValues: undefined,
				statusCode: 404,
			}),
		);

		await expect(generateJson({} as never, { prompt: "prompt" }, schema)).rejects.toMatchObject({
			code: "BAD_GATEWAY",
		});
	});

	it("translates RetryError with maxRetriesExceeded to BAD_GATEWAY", async () => {
		const providerError = new APICallError({
			message: "Provider returned 500",
			url: "https://api.openai.com/v1/chat/completions",
			requestBodyValues: undefined,
			statusCode: 500,
		});
		vi.mocked(generateText).mockRejectedValue(
			new RetryError({
				message: "Failed to generate text after 3 attempts",
				reason: "maxRetriesExceeded",
				errors: [providerError],
			}),
		);

		await expect(generatePlainText({} as never, "prompt")).rejects.toMatchObject({ code: "BAD_GATEWAY" });
	});

	it("preserves the provider error as the BAD_GATEWAY cause", async () => {
		const providerError = new APICallError({
			message: "quota exceeded",
			url: "https://api.openai.com/v1/chat/completions",
			requestBodyValues: undefined,
			statusCode: 429,
		});
		vi.mocked(generateText).mockRejectedValue(providerError);

		const error: { code?: string; cause?: unknown } = await generatePlainText({} as never, "prompt").catch(
			(thrown) => thrown,
		);
		expect(error.code).toBe("BAD_GATEWAY");
		expect(error.cause).toBe(providerError);
	});
});

describe("posting import", () => {
	const context = {
		user: {
			id: "u1",
			name: "Test",
			email: "test@example.com",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
		},
		locale: "en-US" as const,
		reqHeaders: new Headers(),
	};
	beforeEach(() => {
		vi.mocked(generateText).mockReset();
		vi.mocked(aiProvidersService.getDefaultRunnable).mockReset();
		vi.mocked(quotaService.consume).mockReset();
		vi.mocked(quotaService.release).mockReset().mockResolvedValue(undefined);
	});
	it("retains fetched evidence and page fields when optional AI enrichment fails", async () => {
		const source = {
			method: "builtin" as const,
			format: "text" as const,
			requestedUrl: "https://example.com/job",
			retrievedAt: "2026-09-30T12:00:00.000Z",
			truncated: false,
			completeness: "unknown" as const,
		};
		vi.mocked(fetchJobPosting).mockResolvedValue({
			page: { role: "Engineer", company: "Example", location: "Berlin", description: "Actual posting", closesAt: "" },
			text: "Actual posting",
			source,
		});
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue({
			provider: "openai",
			model: "gpt-5",
			apiKey: "test",
		} as never);
		vi.mocked(generateText).mockRejectedValue(new Error("quota reached"));
		await expect(call(aiRouter.parsePosting, { input: source.requestedUrl }, { context })).resolves.toMatchObject({
			role: "Engineer",
			company: "Example",
			location: "Berlin",
			jobDescription: "Actual posting",
			sourceUrl: source.requestedUrl,
			postingSource: source,
			filledBy: "page",
			enrichmentWarning: "ai-unavailable",
		});
		expect(quotaService.release).toHaveBeenCalledWith({ userId: "u1", feature: "posting_read" });
	});
	it("bounds pasted text and declares truncation without needing any provider", async () => {
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue(null);
		const text = "description ".repeat(2000);
		const result = await call(aiRouter.parsePosting, { input: text }, { context });
		expect(result.jobDescription).toBe(text.trim().slice(0, 20_000));
		expect(result.postingSource).toMatchObject({ method: "paste", truncated: true, completeness: "incomplete" });
		expect(generateText).not.toHaveBeenCalled();
		expect(quotaService.consume).not.toHaveBeenCalled();
	});
	it("spends one weekly posting read before asking the model", async () => {
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue({
			provider: "openai",
			model: "gpt-5",
			apiKey: "test",
		} as never);
		vi.mocked(generateText).mockResolvedValue({
			text: '{"company":"Lumen","role":"Engineer","location":"","salary":"","requirements":["React"]}',
		} as never);

		await expect(call(aiRouter.parsePosting, { input: "Engineer at Lumen" }, { context })).resolves.toMatchObject({
			filledBy: "ai",
			enrichmentWarning: null,
		});

		expect(quotaService.consume).toHaveBeenCalledWith({ userId: "u1", feature: "posting_read" });
		expect(vi.mocked(quotaService.consume).mock.invocationCallOrder[0]).toBeLessThan(
			vi.mocked(generateText).mock.invocationCallOrder[0] ?? 0,
		);
		expect(quotaService.release).not.toHaveBeenCalled();
	});
	it("keeps the posting without AI once the weekly posting reads are used up", async () => {
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue({
			provider: "openai",
			model: "gpt-5",
			apiKey: "test",
		} as never);
		vi.mocked(quotaService.consume).mockRejectedValue(
			Object.assign(new Error("Jatah AI pekan ini habis."), { data: { code: "QUOTA_EXHAUSTED" } }),
		);

		await expect(call(aiRouter.parsePosting, { input: "Engineer at Lumen" }, { context })).resolves.toMatchObject({
			jobDescription: "Engineer at Lumen",
			filledBy: "none",
			enrichmentWarning: "quota-exhausted",
		});

		expect(generateText).not.toHaveBeenCalled();
		expect(quotaService.release).not.toHaveBeenCalled();
	});
});

describe("autofill", () => {
	const context = {
		user: {
			id: "u1",
			name: "Test",
			email: "test@example.com",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
		},
		locale: "en-US" as const,
		reqHeaders: new Headers(),
	};

	beforeEach(() => {
		vi.mocked(generateText).mockReset();
		vi.mocked(quotaService.consume).mockReset();
		vi.mocked(quotaService.release).mockReset().mockResolvedValue(undefined);
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue({
			provider: "openai",
			model: "gpt-5",
			apiKey: "test",
		} as never);
	});

	it("spends one weekly posting read before asking the model", async () => {
		vi.mocked(generateText).mockResolvedValue({
			text: '{"company":"Lumen","role":"Engineer","location":"","salary":""}',
		} as never);

		await expect(call(aiRouter.autofill, { jobDescription: "Engineer at Lumen" }, { context })).resolves.toMatchObject({
			company: "Lumen",
			role: "Engineer",
		});

		expect(quotaService.consume).toHaveBeenCalledWith({ userId: "u1", feature: "posting_read" });
		expect(vi.mocked(quotaService.consume).mock.invocationCallOrder[0]).toBeLessThan(
			vi.mocked(generateText).mock.invocationCallOrder[0] ?? 0,
		);
		expect(quotaService.release).not.toHaveBeenCalled();
	});

	it("gives the posting read back when the model fails", async () => {
		vi.mocked(generateText).mockRejectedValue(new Error("provider down"));

		await expect(call(aiRouter.autofill, { jobDescription: "Engineer at Lumen" }, { context })).rejects.toBeDefined();

		expect(quotaService.release).toHaveBeenCalledWith({ userId: "u1", feature: "posting_read" });
	});

	it("does not ask the model once the weekly posting reads are used up", async () => {
		vi.mocked(quotaService.consume).mockRejectedValue(new Error("QUOTA_EXHAUSTED"));

		await expect(call(aiRouter.autofill, { jobDescription: "Engineer at Lumen" }, { context })).rejects.toBeDefined();

		expect(generateText).not.toHaveBeenCalled();
		expect(quotaService.release).not.toHaveBeenCalled();
	});

	it("spends nothing without an AI provider", async () => {
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue(null);

		await expect(call(aiRouter.autofill, { jobDescription: "Engineer at Lumen" }, { context })).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});

		expect(quotaService.consume).not.toHaveBeenCalled();
	});
});

describe("match score preview", () => {
	const context = {
		user: {
			id: "u1",
			name: "Test",
			email: "test@example.com",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
		},
		locale: "en-US" as const,
		reqHeaders: new Headers(),
	};
	const application = { id: "app-1", resumeId: "resume-1", jobDescription: "Frontend engineer, React" };

	beforeEach(() => {
		vi.mocked(generateText).mockReset();
		vi.mocked(quotaService.consume).mockReset();
		vi.mocked(quotaService.release).mockReset();
		vi.mocked(applicationService.getById).mockResolvedValue(application as never);
		vi.mocked(resumeService.getById).mockResolvedValue({ id: "resume-1", data: { basics: { name: "Demo" } } } as never);
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue({
			provider: "openai",
			model: "gpt-5",
			apiKey: "test",
		} as never);
	});

	it("spends one weekly job match before asking the model", async () => {
		vi.mocked(generateText).mockResolvedValue({
			text: '{"score":72,"gaps":["GraphQL"],"strengths":["React"]}',
		} as never);

		await expect(call(aiRouter.matchScore, { id: "app-1" }, { context })).resolves.toMatchObject({ score: 72 });

		expect(quotaService.consume).toHaveBeenCalledWith({ userId: "u1", feature: "job_match" });
		expect(vi.mocked(quotaService.consume).mock.invocationCallOrder[0]).toBeLessThan(
			vi.mocked(generateText).mock.invocationCallOrder[0] ?? 0,
		);
		expect(quotaService.release).not.toHaveBeenCalled();
	});

	it("gives the job match back when the model fails", async () => {
		vi.mocked(generateText).mockRejectedValue(new Error("provider down"));

		await expect(call(aiRouter.matchScore, { id: "app-1" }, { context })).rejects.toBeDefined();

		expect(quotaService.release).toHaveBeenCalledWith({ userId: "u1", feature: "job_match" });
	});

	it("does not ask the model once the weekly job matches are used up", async () => {
		vi.mocked(quotaService.consume).mockRejectedValue(new Error("QUOTA_EXHAUSTED"));

		await expect(call(aiRouter.matchScore, { id: "app-1" }, { context })).rejects.toBeDefined();

		expect(generateText).not.toHaveBeenCalled();
		expect(quotaService.release).not.toHaveBeenCalled();
	});

	it("spends nothing when the application has no resume or posting yet", async () => {
		vi.mocked(applicationService.getById).mockResolvedValue({ ...application, jobDescription: null } as never);

		await expect(call(aiRouter.matchScore, { id: "app-1" }, { context })).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});

		expect(quotaService.consume).not.toHaveBeenCalled();
	});
});

// FT-09: tailoring a resume spends one application credit; a tailoring that fails is not a use.
describe("tailor resume credit", () => {
	const context = {
		user: {
			id: "u1",
			name: "Test",
			email: "test@example.com",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
		},
		locale: "en-US" as const,
		reqHeaders: new Headers(),
	};
	const application = {
		id: "app-1",
		company: "Acme",
		role: "Frontend engineer",
		resumeId: "resume-1",
		jobDescription: "Frontend engineer, React",
	};

	beforeEach(() => {
		vi.mocked(generateText).mockReset();
		vi.mocked(billingService.consumeCredit).mockReset().mockResolvedValue({ ok: true, remaining: 2 });
		vi.mocked(billingService.refundCredit).mockReset().mockResolvedValue({ ok: true, balance: 3 });
		vi.mocked(applicationService.getById).mockResolvedValue(application as never);
		vi.mocked(resumeService.getById).mockResolvedValue({ id: "resume-1", data: { summary: { content: "" } } } as never);
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue({
			provider: "openai",
			model: "gpt-5",
			apiKey: "test",
		} as never);
	});

	it("gives the application credit back when tailoring fails", async () => {
		vi.mocked(generateText).mockRejectedValue(new Error("provider down"));

		await expect(call(aiRouter.tailorResume, { id: "app-1" }, { context })).rejects.toBeDefined();

		expect(billingService.consumeCredit).toHaveBeenCalledWith(
			expect.objectContaining({ userId: "u1", kind: "application" }),
		);
		expect(billingService.refundCredit).toHaveBeenCalledTimes(1);
		expect(billingService.refundCredit).toHaveBeenCalledWith(
			expect.objectContaining({ userId: "u1", kind: "application" }),
		);
	});

	it("still fails with the original error when the refund itself fails", async () => {
		vi.mocked(generateText).mockRejectedValue(new Error("provider down"));
		vi.mocked(billingService.refundCredit).mockRejectedValue(new Error("db down"));
		const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

		await expect(call(aiRouter.tailorResume, { id: "app-1" }, { context })).rejects.not.toThrow("db down");
		expect(log).toHaveBeenCalled();
		log.mockRestore();
	});

	it("spends nothing when the application has no posting yet", async () => {
		vi.mocked(applicationService.getById).mockResolvedValue({ ...application, jobDescription: null } as never);

		await expect(call(aiRouter.tailorResume, { id: "app-1" }, { context })).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});
		expect(billingService.consumeCredit).not.toHaveBeenCalled();
		expect(billingService.refundCredit).not.toHaveBeenCalled();
	});
});

// Found 2026-12-22: the prepared letter claimed Excel skills only the posting mentioned, and carried its own letterhead
// on top of the one the page draws. The letter editor's prompt already rules out both, so both paths share it.
describe("prepared documents", () => {
	const context = {
		user: {
			id: "u1",
			name: "Test",
			email: "test@example.com",
			emailVerified: true,
			createdAt: new Date(),
			updatedAt: new Date(),
		},
		locale: "id-ID" as const,
		reqHeaders: new Headers(),
	};

	beforeEach(() => {
		vi.mocked(generateText).mockReset();
		vi.mocked(coverLetterService.create)
			.mockReset()
			.mockResolvedValue({ id: "letter-1" } as never);
		vi.mocked(applicationService.getById).mockResolvedValue({
			id: "app-1",
			company: "Acme",
			role: "Staf Administrasi",
			location: "Yogyakarta",
			resumeId: "resume-1",
			jobDescription: "Mahir VLOOKUP",
		} as never);
		vi.mocked(resumeService.getById).mockResolvedValue({ id: "resume-1", data: defaultResumeData } as never);
		vi.mocked(aiProvidersService.getDefaultRunnable).mockResolvedValue({ provider: "openai", model: "gpt-5" } as never);
	});

	it("writes the letter with the letter editor's rules", async () => {
		vi.mocked(generateText).mockResolvedValue({ text: "Isi surat." } as never);

		await call(aiRouter.draftMessage, { id: "app-1", kind: "cover-letter" }, { context });

		expect(vi.mocked(generateText).mock.calls[0]?.[0]).toMatchObject({ system: letterDraftSystemPrompt });
		expect(JSON.stringify(vi.mocked(generateText).mock.calls[0]?.[0].messages)).toContain("Mahir VLOOKUP");
	});

	it("asks for the match reasons in the posting's language", async () => {
		vi.mocked(generateText).mockResolvedValue({ text: '{"score":72,"gaps":[],"strengths":[]}' } as never);

		await call(aiRouter.matchScore, { id: "app-1" }, { context });

		expect(JSON.stringify(vi.mocked(generateText).mock.calls[0]?.[0].messages)).toContain(
			"in the language of the job description",
		);
	});
});
