import { describe, expect, it } from "vitest";
import { agentReasoningOptions, taskReasoningOptions } from "./reasoning";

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

// Measured 2026-12-22 on Yeta: without the setting, GLM 5.3 Flash spent all 8,192 output tokens thinking on a resume
// review and returned an empty reply after 71 seconds; at "low" the same review came back complete in 32 seconds.
describe("taskReasoningOptions", () => {
	it("keeps one-shot tasks short on the server's openai-compatible model", () => {
		expect(
			taskReasoningOptions({ serverProvider: "openai-compatible", provider: "openai-compatible", effort: "max" }),
		).toEqual({ openaiCompatible: { reasoningEffort: "low" } });
	});

	it("sends nothing where the agent sends nothing", () => {
		expect(
			taskReasoningOptions({ serverProvider: "openai-compatible", provider: "openai-compatible", effort: undefined }),
		).toBeUndefined();
		expect(
			taskReasoningOptions({ serverProvider: undefined, provider: "openai-compatible", effort: "max" }),
		).toBeUndefined();
		expect(taskReasoningOptions({ serverProvider: "anthropic", provider: "anthropic", effort: "max" })).toBeUndefined();
	});
});
