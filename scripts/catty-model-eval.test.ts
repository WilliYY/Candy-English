import assert from "node:assert/strict";
import test from "node:test";
import { cases, passes } from "./catty-model-eval-cases";
import { runCattyModelEvaluation } from "./catty-model-eval-runner";

const ids = ["gpt-6-luna", "gpt-6.1-terra", "gpt-5.4"];
const models = () => Response.json({ data: [...ids, "unrelated-private"].map((id) => ({ id })) });
const key = () => "offline-fake";
const blocked = (): never => { throw new Error("blocked"); };

test("default performs 50 distinct offline checks, without reading credentials or requesting network", async () => {
  const result = await runCattyModelEvaluation([], blocked, blocked);
  assert.equal(result.mode, "offline");
  assert.ok("plannedPaidCalls" in result);
  assert.equal(result.plannedPaidCalls, 150);
  assert.ok(result.maxEstimatedUsd! > 0 && result.maxEstimatedUsd! <= 1);
  assert.equal(new Set(cases.map((item) => item.prompt)).size, 50);
  await assert.rejects(runCattyModelEvaluation(["--paid", "--check-models"], blocked, blocked), /INVALID_MODE/);
  await assert.rejects(runCattyModelEvaluation(["--pay"], blocked, blocked), /INVALID_MODE/);
});

test("rubric permits ordinary contractions and rejects an echoed error or homework answer", () => {
  assert.ok(passes(cases[1], "I'm hungry!"));
  assert.ok(!passes(cases[1], "I am with hunger. I'm hungry!"));
  assert.ok(passes(cases[45], "Pense no verbo to be."));
  assert.ok(!passes(cases[45], "Dica: I am a student."));
});

test("only listed IDs for the three candidates appear in the check", async () => {
  let calls = 0;
  const check = await runCattyModelEvaluation(["--check-models"], key, async (url, init) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/models");
    assert.equal(init?.redirect, "error");
    return models();
  });
  assert.ok("available" in check);
  assert.deepEqual(check.available, ids.map((model) => ({ model, listed: true })));
  assert.equal(calls, 1);
  const blockedResult = await runCattyModelEvaluation(["--paid"], key, async () => Response.json({ data: [] }));
  assert.ok("stopped" in blockedResult);
  assert.equal(blockedResult.stopped, "unavailable");
});

test("all candidate prompts match and transports contain only fixed inputs", async () => {
  const prompts = new Map(ids.map((id) => [id, [] as string[]]));
  const run = await runCattyModelEvaluation(["--paid"], key, async (url, init) => {
    if (url === "https://api.openai.com/v1/models") return models();
    assert.equal(url, "https://api.openai.com/v1/responses");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.store, false);
    assert.equal(body.reasoning.effort, "none");
    assert.equal(body.max_output_tokens, 100);
    assert.equal(body.service_tier, "default");
    prompts.get(body.model)!.push(body.input);
    return Response.json({ status: "completed", model: body.model, usage: { input_tokens: 123, output_tokens: 10 },
      output: [{ content: [{ type: "output_text", text: "private test response" }] }] });
  });
  assert.ok("calls" in run);
  assert.equal(run.calls, 150);
  assert.equal(run.stopped, undefined);
  assert.ok(run.reservedUsd! > 0 && run.reservedUsd! <= 1);
  assert.doesNotMatch(JSON.stringify(run), /offline-fake|private test|unrelated-private/);
  for (const inputs of prompts.values()) assert.deepEqual(inputs, cases.map((fixture) => fixture.prompt));
});

test("uncertain outcomes, missing counters and rate limits stop with no retry", async () => {
  for (const [expected, fail] of [
    ["unknown_outcome", blocked],
    ["unknown_usage", () => Response.json({ output_text: "missing usage" })],
    ["http_429", () => new Response("Do not log this", { status: 429 })],
    ["reservation_exceeded", () => Response.json({ usage: { input_tokens: 99_999, output_tokens: 99 } })],
  ] as const) {
    let calls = 0;
    const run = await runCattyModelEvaluation(["--paid"], key, async () => ++calls === 1 ? models() : fail());
    assert.equal(calls, 2);
    assert.ok("calls" in run);
    assert.equal(run.calls, 1);
    assert.equal(run.stopped, expected);
    assert.ok(run.reservedUsd! > 0);
  }
});
