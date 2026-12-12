// The LLMProvider rows the prompt optimizer saves against.
//
// POST /api/promptoptimizer looks a provider up by name and answers 404
// "llm_provider_not_found" when it is missing, so these must exist in every
// database. The names must match providerLabel() in
// frontend/src/components/PromptInput.tsx exactly.
const LLM_PROVIDER_NAMES = ["OpenAI (ChatGPT)", "Anthropic Claude", "Google Gemini", "Perplexity AI", "Other"];

module.exports = { LLM_PROVIDER_NAMES };
