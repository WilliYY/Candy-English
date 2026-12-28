type Provider = "openai";
type Channel = "ava" | "whatsapp" | "morning" | "evaluation";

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
  const usage = fields(response.usage);
  const name = typeof response.model === "string" ? response.model : model;
  const input = tokens(usage.input_tokens);
  const cached = tokens(fields(usage.input_tokens_details).cached_tokens);
  const total = tokens(usage.total_tokens);
  const output = tokens(usage.output_tokens);
  return {
    channel,
    provider,
    model: /^gpt-\d+(?:\.\d+)?(?:-(?:nano|mini|luna|terra|preview|pro|\d{2,4}))*$/.test(name) ? name : "other",
    input,
    cached,
    output,
    total,
  };
}

export function recordCattyUsage(provider: Provider, model: string, data: unknown, channel: Channel = "ava") {
  console.info("[catty-usage]", JSON.stringify(cattyUsageSummary(provider, model, data, channel)));
}
