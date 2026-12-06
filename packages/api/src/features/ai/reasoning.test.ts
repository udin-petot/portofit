import { describe, expect, it } from "vitest";
import { agentReasoningOptions } from "./reasoning";

// Decided 2026-12-06: run the server-managed assistant at the highest reasoning effort. GLM 5.3 Flash defaults to
// "max" on Z.ai, but through the gateway a request without the setting thought for ~30 tokens; with
// reasoning_effort "max" it thought for 1,300 to 2,400.
describe("agentReasoningOptions", () => {
	it("sends the configured effort to the server's openai-compatible model", () => {
		expect(
			agentReasoningOptions({ serverProvider: "openai-compatible", provider: "openai-compatible", effort: "max" }),
		).toEqual({ openaiCompatible: { reasoningEffort: "max" } });
	});

	it("leaves the model at its default when no effort is configured", () => {
		expect(
			agentReasoningOptions({ serverProvider: "openai-compatible", provider: "openai-compatible", effort: undefined }),
		).toBeUndefined();
	});

	it("never applies the server setting to a personal provider", () => {
		expect(agentReasoningOptions({ serverProvider: undefined, provider: "openai-compatible", effort: "max" })).toBe(
			undefined,
		);
	});

	it("leaves other providers alone, whose effort names differ", () => {
		expect(agentReasoningOptions({ serverProvider: "anthropic", provider: "anthropic", effort: "max" })).toBe(
			undefined,
		);
	});
});
