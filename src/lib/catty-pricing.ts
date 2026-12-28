// Standard short context, nano-USD per token. Reserve the higher cache-write
// price for GPT-6. Report standard input rates without cache discounts.
const prices = new Map([
  ["gpt-6-luna", [100, 500, 125]],
  ["gpt-6.1-terra", [1000, 5000, 1250]],
  ["gpt-5.4-nano", [200, 1250, 200]],
  ["gpt-5.4", [2500, 15000, 2500]],
]);

export function estimateMicros(model: string, input: number, output: number, usdCents: number, reserve = false) {
  const rates = prices.get(model.replace(/-\d{4}-\d{2}-\d{2}$/, ""));
  if (!rates || ![input, output, usdCents].every(x => Number.isSafeInteger(x) && x >= 0) ||
      usdCents < 1 || usdCents > 5000 || input > 100_000 || output > 4096) throw new Error("CATTY_PRICE_UNAVAILABLE");
  const nanoUsd = input * rates[reserve ? 2 : 0] + output * rates[1];
  return BigInt(Math.ceil(nanoUsd * usdCents / 100_000));
}

export type PriceRequest = { model: string; instructions: string; input: string; max_output_tokens: number };
export function estimateReservation(data: PriceRequest, usdCents: number) {
  const bytes = Buffer.byteLength(data.instructions) + Buffer.byteLength(data.input);
  if (!bytes || bytes > 64_000 || data.max_output_tokens < 1 || data.max_output_tokens > 320) {
    throw new Error("CATTY_REQUEST_LIMIT");
  }
  // UTF-8 bytes bound text tokens. Allow room for message framing.
  return estimateMicros(data.model, bytes + 512, data.max_output_tokens, usdCents, true);
}
