type AgentReasoningInput = {
	/** AI_PROVIDER: set only when PortoFit runs the AI, which turns personal providers off. */
	serverProvider: string | undefined;
	/** The provider this run uses. */
	provider: string;
	/** AI_REASONING_EFFORT. */
	effort: string | undefined;
};

/**
 * Provider options that set the reasoning effort of the server-managed agent. Only the openai-compatible provider
 * takes the setting here, because effort names differ between providers ("max" is a Z.ai value). Anything else, and a
 * deployment without AI_REASONING_EFFORT, keeps the provider's default.
 */
export function agentReasoningOptions(input: AgentReasoningInput) {
	if (!input.effort || !input.serverProvider) return undefined;
	if (input.provider !== "openai-compatible" || input.serverProvider !== input.provider) return undefined;

	return { openaiCompatible: { reasoningEffort: input.effort } };
}

/**
 * Reasoning for one-shot tasks (review, letters, matching, parsing), which never need the agent's effort. Left at the
 * model's default, GLM 5.3 Flash can spend its whole output allowance thinking and return an empty reply.
 */
export function taskReasoningOptions(input: AgentReasoningInput) {
	return agentReasoningOptions({ ...input, effort: input.effort && "low" });
}
