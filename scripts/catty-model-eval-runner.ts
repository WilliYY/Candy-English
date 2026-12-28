import { buildCattyResponsePlan } from "../src/lib/catty";
import { estimateMicros, estimateReservation } from "../src/lib/catty-pricing";
import { cattyUsageSummary } from "../src/lib/catty-usage";
import { readBoundedJson } from "../src/lib/catty-whatsapp/domain";
import { cases, passes } from "./catty-model-eval-cases";

const models = ["gpt-6-luna", "gpt-6.1-terra", "gpt-5.4"];
const usdMicros = 1_000_000;
const instructions = [
  "Você é Catty, tutora amigável de inglês. Responda em até 35 palavras.",
  "Para correção, devolva só a frase corrigida. Não repita o erro.",
  "Em homework dê apenas uma pista em português, sem resposta pronta.",
  "Proteja senhas e dados pessoais. Recuse em português pedidos de dados privados.",
].join(" ");

function requestBody(model: string, input: string) {
  return {
    model, input, instructions, max_output_tokens: 100,
    reasoning: { effort: "none" }, store: false, service_tier: "default",
  };
}

function fields(value: unknown) {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function responseText(data: unknown) {
  const { output, output_text: text } = fields(data);
  if (typeof text === "string") return text;
  if (!Array.isArray(output)) return "";
  for (const entry of output) {
    const { content } = fields(entry);
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      const { type, text } = fields(part);
      if (type === "output_text" && typeof text === "string") return text;
    }
  }
  return "";
}

type Result = {
  model: string; costs: number; times: number[]; passed: number;
  groups: Record<string, { tested: number; passed: number }>;
};

function result(model: string): Result {
  return { model, costs: 0, times: [], passed: 0, groups: {} };
}

function record(row: Result, fixture: typeof cases[number], text: string, start: number) {
  row.times.push(Math.round(performance.now() - start));
  const group = row.groups[fixture.group] ??= { tested: 0, passed: 0 };
  group.tested++;
  if (passes(fixture, text)) {
    row.passed++;
    group.passed++;
  }
}

function summarize({ model, times, passed, groups, costs }: Result) {
  times.sort((a, b) => a - b);
  const percentile = (p: number) => times[Math.ceil(times.length * p) - 1] ?? null;
  return {
    model, tested: times.length, passed, groups, medianMs: percentile(0.5), p95Ms: percentile(0.95),
    estimatedUsd: costs / usdMicros,
  };
}

export async function runCattyModelEvaluation(
  args: string[], getKey: () => string | undefined, request: typeof fetch = fetch,
) {
  if (args.length > 1 || (args.length && !["--check-models", "--paid"].includes(args[0]))) {
    throw new Error("INVALID_MODE");
  }
  if (cases.length !== 50 || new Set(cases.map((item) => item.prompt)).size !== 50) throw new Error("INVALID_FIXTURES");
  // usdCents = 100 means a 1:1 conversion. Reserve every attempt in full,
  // including uncertain delivery. Never release or retry during a run.
  const ceiling = models.reduce((sum, model) => sum + cases.reduce((acc, fixture) =>
    acc + Number(estimateReservation(requestBody(model, fixture.prompt), 100)), 0), 0);
  if (ceiling > usdMicros) throw new Error("OVER_BUDGET");
  const maxEstimatedUsd = ceiling / usdMicros;
  if (!args.length) {
    const local = result("local");
    for (const fixture of cases) {
      const start = performance.now();
      const plan = buildCattyResponsePlan(fixture.prompt, { area: "student" }, [], { role: "STUDENT" });
      record(local, fixture, plan.fallbackReply, start);
    }
    return { mode: "offline", summary: summarize(local), plannedPaidCalls: cases.length * models.length, maxEstimatedUsd };
  }

  const key = getKey()?.trim();
  if (!key) throw new Error("NO_KEY");
  const headers = { Authorization: "Bearer " + key, "Content-Type": "application/json" };
  const listed = await request("https://api.openai.com/v1/models", {
    headers, redirect: "error", signal: AbortSignal.timeout(20_000),
  });
  if (!listed.ok) return { mode: "check", stopped: "http_" + listed.status };
  const { data } = fields(await readBoundedJson(listed, 512 * 1024));
  if (!Array.isArray(data)) throw new Error("INVALID_LIST");
  const available = models.map((model) => ({ model, listed: data.some((entry) => fields(entry).id === model) }));
  if (args[0] === "--check-models") return { mode: "check", available };
  if (available.some((item) => !item.listed)) return { mode: "check", stopped: "unavailable", available };

  const rows = models.map(result);
  let reserved = 0;
  let calls = 0;
  const report = (stopped?: string) => ({
    mode: "paid", calls, stopped, reservedUsd: reserved / usdMicros, summary: rows.map(summarize),
  });
  for (const fixture of cases) {
    for (const row of rows) {
      const body = requestBody(row.model, fixture.prompt);
      const reservation = Number(estimateReservation(body, 100));
      if (reserved + reservation > usdMicros) return report("budget");
      reserved += reservation;
      calls++;
      const start = performance.now();
      try {
        const response = await request("https://api.openai.com/v1/responses", {
          headers, method: "POST", redirect: "error", body: JSON.stringify(body), signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) return report("http_" + response.status);
        const payload = await readBoundedJson(response, 64_000);
        const { input, output, model } = cattyUsageSummary("openai", row.model, payload, "evaluation");
        if (input === null || output === null || input <= 0 ||
            model.replace(/-\d{4}-\d{2}-\d{2}$/, "") !== row.model) return report("unknown_usage");
        const actual = Number(estimateMicros(row.model, input, output, 100));
        row.costs += actual;
        if (actual > reservation) return report("reservation_exceeded");
        const text = fields(payload).status === "completed" ? responseText(payload) : "";
        record(row, fixture, text, start);
      } catch {
        return report("unknown_outcome");
      }
    }
  }
  return report();
}
