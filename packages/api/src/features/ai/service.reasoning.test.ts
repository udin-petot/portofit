import { afterEach, expect, it, vi } from "vitest";
import { generateText } from "ai";

vi.mock("@reactive-resume/env/server", () => ({
	env: { AI_PROVIDER: "openai-compatible", AI_REASONING_EFFORT: "max", AI_FALLBACK_MODELS: "backup-model" },
}));

const { getModelWithFallback } = await import("./service");

afterEach(() => {
	vi.unstubAllGlobals();
});

it("asks the server's model for short reasoning on one-shot tasks", async () => {
	const fetchMock = vi.fn(async (_url: unknown, _init?: RequestInit) =>
		Response.json({
			id: "1",
			created: 0,
			model: "main-model",
			choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
		}),
	);
	vi.stubGlobal("fetch", fetchMock);

	const { text } = await generateText({
		model: getModelWithFallback({
			provider: "openai-compatible",
			model: "main-model",
			apiKey: "test-key",
			baseURL: "https://example.test/v1",
		}),
		prompt: "hi",
	});

	expect(text).toBe("ok");
	expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
		model: "main-model",
		reasoning_effort: "low",
	});
});
