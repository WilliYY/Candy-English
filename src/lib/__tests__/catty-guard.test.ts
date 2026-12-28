import assert from "node:assert/strict";
import test from "node:test";
import { buildCattyInput, buildCattyResponsePlan } from "../catty";
import { handleCattyChatRequest, requestCattyGpt } from "../catty-chat-handler";
import { canUseCattyGpt, cattyQuotaCounters, containsPrivateCattyData, CATTY_CHAT_LIMITS } from "../catty-guard";
import { generateWhatsappReply } from "../catty-whatsapp/reply";

const url = "https://school.example/api/catty/chat";
const user = { id: "fixture-only", role: "TEACHER" } as const;
const ready = async () => true;
const success = () => Response.json({ output_text: "Try using a short sentence to talk about your weekend." });

test("uses the local calendar and keeps birth dates out of prompts", () => {
  const birthday = new Date("2013-12-28T00:00:00Z");
  const before = new Date("2026-12-28T02:59:59Z");
  const after = new Date("2026-12-28T03:00:00Z");
  assert.equal(canUseCattyGpt("STUDENT", birthday, before), false);
  assert.equal(canUseCattyGpt("STUDENT", birthday, after), true);
  assert.equal(canUseCattyGpt("STUDENT", null), false);
  assert.equal(canUseCattyGpt("STUDENT", new Date("invalid")), false);
  assert.equal(canUseCattyGpt("TEACHER"), true);
  assert.equal(canUseCattyGpt("ADMIN"), true);
  const counters = cattyQuotaCounters(user.id, before, "gpt");
  assert.equal(counters[1].period, 20261227);
  assert.equal(cattyQuotaCounters(user.id, after, "gpt")[2].period, 20261228);
  assert.equal(counters[2].key, cattyQuotaCounters("another", before, "gpt")[2].key);
  assert.notEqual(counters[0].key, cattyQuotaCounters("another", before, "gpt")[0].key);
  assert.ok(!JSON.stringify(counters).includes(user.id));
});

test("rejects large, malformed and cross-site bodies before database or provider calls", async () => {
  for (const [body, status, headers] of [
    ["{}", 413, { "content-length": "999999" }],
    ["x".repeat(CATTY_CHAT_LIMITS.bodyBytes + 1), 413, {}],
    ["{", 400, {}],
    [JSON.stringify({ message: "a".repeat(601) }), 400, {}],
    [JSON.stringify({ message: "Hello!" }), 403, { "sec-fetch-site": "cross-site" }],
  ] as const) {
    const reply = await handleCattyChatRequest(new Request(url, { method: "POST", headers, body }), user);
    assert.equal(reply.status, status);
  }
});

test("repeated invalid requests are throttled before parsing", async () => {
  const send = () => handleCattyChatRequest(new Request(url, { method: "POST", body: "{" }), { ...user, id: "rate-fixture" });
  for (let i = 0; i < CATTY_CHAT_LIMITS.requestsPerMinute; i++) assert.equal((await send()).status, 400);
  const reply = await send();
  assert.equal(reply.status, 429);
  assert.equal(reply.headers.get("Retry-After"), "60");
});

test("blocks contact information and credentials before persistence and never echoes them", async () => {
  for (const message of ["mail@example.test", "Telefone (11) 99999-0000", "senha: exemplo123", "API key = fixture-only", "CPF 123.456.789-00"]) {
    assert.ok(containsPrivateCattyData(message));
    const reply = await handleCattyChatRequest(new Request(url, { method: "POST", body: JSON.stringify({ message }) }), user);
    const data = await reply.json();
    assert.equal(data.source, "fallback");
    assert.ok(!data.reply.includes(message));
  }
  assert.equal(containsPrivateCattyData("Como digo senha em inglês?"), false);
});

test("ordinary and named requests only use OpenAI, including when a Google key exists", async (t) => {
  const previous = { openai: process.env.OPENAI_API_KEY, gemini: process.env.GEMINI_API_KEY };
  t.after(() => {
    if (previous.openai === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previous.openai;
    if (previous.gemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous.gemini;
  });
  process.env.OPENAI_API_KEY = "offline-test";
  process.env.GEMINI_API_KEY = "unused-offline-test";
  const attempts: string[] = [];
  const fake: typeof fetch = async (target, init) => {
    attempts.push(String(target));
    assert.equal(init?.redirect, "error");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.store, false);
    assert.equal(body.max_output_tokens, 280);
    return success();
  };
  for (const question of ["Quero praticar inglês", "Catty, quero praticar inglês"]) {
    const plan = buildCattyResponsePlan(question);
    const answer = await requestCattyGpt(user.id, plan, true, () => buildCattyInput(question, [], {}, plan), ready, fake);
    assert.equal(answer?.source, "openai");
  }
  const plan = buildCattyResponsePlan("Quero praticar inglês");
  const prompt = () => "Tell me about your weekend.";
  const failed: typeof fetch = async (target) => {
    attempts.push(String(target));
    return new Response(null, { status: 429 });
  };
  assert.equal(await requestCattyGpt(user.id, plan, true, prompt, ready, failed), null);
  assert.equal(attempts.length, 3);
  assert.equal(await requestCattyGpt(user.id, plan, false, prompt, ready, fake), null);
  assert.equal(await requestCattyGpt(user.id, plan, true, prompt, async () => false, fake), null);
  assert.equal(await requestCattyGpt(user.id, plan, true, prompt, async () => { throw new Error("offline"); }, fake), null);
  assert.equal(await requestCattyGpt(user.id, plan, true, () => "Earlier: fixture@example.test", ready, fake), null);
  assert.equal(await requestCattyGpt(user.id, plan, true, () => "x".repeat(32769), ready, fake), null);
  assert.equal(await requestCattyGpt(user.id, buildCattyResponsePlan("I have 15 years."), true, prompt, ready, fake), null);
  assert.equal(attempts.length, 3);
  const concurrent = await Promise.all([1, 2].map(() => requestCattyGpt(user.id, plan, true, prompt, ready, fake)));
  assert.equal(concurrent.filter(Boolean).length, 1);
  assert.equal(attempts.length, 4);
  assert.deepEqual([...new Set(attempts)], ["https://api.openai.com/v1/responses"]);
  assert.ok(!(await generateWhatsappReply("fixture@example.test", [], fake)).includes("@"));
  delete process.env.OPENAI_API_KEY;
  assert.equal(await requestCattyGpt(user.id, plan, true, prompt, ready, fake), null);
  assert.equal(attempts.length, 4);
});
