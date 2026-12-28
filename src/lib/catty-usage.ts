type Provider = "openai" | "gemini";
type Channel = "ava" | "whatsapp" | "morning";

function fields(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function tokens(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

// A successful provider response can incur usage even if its text fails our checks.
// Never log prompts, user IDs, keys, raw provider payloads or unrecognized model names.
export function cattyUsageSummary(provider: Provider, model: string, data: unknown, channel: Channel = "ava") {
  const response = fields(data);
  const openai = provider === "openai";
  const usage = fields(openai ? response.usage : response.usageMetadata);
  const reportedModel = openai ? response.model : response.modelVersion;
  const name = typeof reportedModel === "string" ? reportedModel : model;
  const input = tokens(openai ? usage.input_tokens : usage.promptTokenCount);
  const cached = tokens(openai ? fields(usage.input_tokens_details).cached_tokens : usage.cachedContentTokenCount);
  const total = tokens(openai ? usage.total_tokens : usage.totalTokenCount);
  const candidates = tokens(usage.candidatesTokenCount);
  const thoughts = tokens(usage.thoughtsTokenCount);
  const output = openai ? tokens(usage.output_tokens) :
    total !== null && input !== null && total >= input ? total - input :
    candidates !== null ? candidates + (thoughts ?? 0) : null;
  return {
    channel,
    provider,
    model: /^(?:gpt|gemini)-\d+(?:\.\d+)?(?:-(?:nano|mini|flash|lite|preview|pro|\d{2,4}))*$/.test(name) ? name : "other",
    input,
    cached,
    output,
    total,
  };
}

export function recordCattyUsage(provider: Provider, model: string, data: unknown, channel: Channel = "ava") {
  console.info("[catty-usage]", JSON.stringify(cattyUsageSummary(provider, model, data, channel)));
}
