import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCattyInput,
  buildCattyResponsePlan,
  type CattyMessage,
} from "../catty";
import { getCattyStudyReply } from "../catty-study";
import { cattyUsageSummary } from "../catty-usage";
import { generateWhatsappReply } from "../catty-whatsapp/reply";

const user = (text: string): CattyMessage => ({ from: "user", text });
const catty = (text: string): CattyMessage => ({ from: "catty", text });
const student = { area: "student" } as const;
const cafe = [user("Como eu peço um café em inglês?"), catty("Could I have a coffee, please?")];
const follow = "E se fossem dois?";

test("keeps a café order through short follow-ups, including a change in register", () => {
  const plan = buildCattyResponsePlan(follow, student, cafe);
  assert.equal(plan.localStudy, true);
  assert.match(plan.fallbackReply, /Could I have two coffees, please\?/);
  assert.match(getCattyStudyReply("E mais formal?", [...cafe, user(follow), catty(plan.fallbackReply)])!, /May I have two coffees/);
  assert.match(getCattyStudyReply("What about three?", [user("How can I order water?")])!, /three glasses of water/);
});

test("uses only the latest unambiguous topic and respects a reset", () => {
  assert.match(getCattyStudyReply(follow, [...cafe, user("Como pedir um sanduíche?")])!, /two sandwiches/);
  for (const context of [[], [...cafe, user("Outro tema")], [...cafe, user("Como digo carro?")],
    [user("Como pedir café e chá?")], [user("Eu gosto de café.")]]) {
    assert.equal(getCattyStudyReply(follow, context), undefined);
  }
});

test("local study reaches beyond eight messages without increasing the provider window", () => {
  const history = [user("Como pedir um café em inglês? segredo123"), ...Array.from({ length: 6 }, () =>
    [catty("Try a different number."), user("Ok")]).flat()];
  const plan = buildCattyResponsePlan(follow, student, history.slice(-8), undefined, history);
  assert.match(plan.fallbackReply, /two coffees/);
  assert.doesNotMatch(plan.fallbackReply, /segredo123/);
  assert.doesNotMatch(buildCattyInput(follow, history, student, plan), /segredo123/);
  assert.equal(getCattyStudyReply(follow, [...history, ...history.slice(1), ...history.slice(1)]), undefined);
});

test("practice difficulty adapts to the registered level", () => {
  const reply = (studentLevel: string) => buildCattyResponsePlan(follow, student, cafe,
    { role: "STUDENT", studentLevel }).fallbackReply;
  assert.match(reply("A1"), /Para pedir/);
  assert.match(reply("Intermediário"), /to go/);
  assert.match(reply("C1"), /casual/);
});

for (const [mistake, exercise, answer] of [
  ["I am agree with you.", "I ___ with you.", "agree"],
  ["I have 15 years.", "I ___ ten years old.", "am"],
  ["I am with hunger.", "I'm ___ and I want a snack.", "hungry"],
  ["I go to school yesterday.", "I ___ to school yesterday.", "went"],
]) {
  test("reviews an earlier attempt and stops after success: " + mistake, () => {
    const history = [user(mistake), catty("Try that again.")];
    assert.equal(getCattyStudyReply("Vamos praticar", history)?.includes(exercise), false);
    const review = buildCattyResponsePlan("Vamos revisar meus erros?", student, history);
    assert.equal(review.localStudy, true);
    assert.ok(review.fallbackReply.includes(exercise));
    assert.ok(!review.fallbackReply.includes(mistake));
    const turns = [...history, user("Vamos revisar?"), catty(review.fallbackReply)];
    assert.ok(getCattyStudyReply("Dica", turns)?.includes(exercise));
    assert.ok(getCattyStudyReply(answer, turns)?.includes(exercise.replace("___", answer)));
    assert.doesNotMatch(getCattyStudyReply("Vamos revisar?", [...turns, user(answer)])!, /___/);
    assert.ok(getCattyStudyReply("Vamos praticar", [...history, user("ok"), catty("Try it"), user("sim")])?.includes(exercise));
  });
}

test("does not inherit another learner's practice, a solved mistake or Catty's example", () => {
  for (const history of [[], [catty("I am agree")], [user("I am agree"), user("I agree.")],
    [user("I am agree"), user("Vamos mudar de assunto")]]) {
    assert.doesNotMatch(getCattyStudyReply("Revisar meus erros", history)!, /___/);
  }
});

test("does not complete a student's homework by using a follow-up", () => {
  const result = buildCattyResponsePlan(follow, { area: "student", task: "responder-homework" }, cafe);
  assert.doesNotMatch(result.fallbackReply, /two coffees/);
  assert.ok(!result.localStudy);
  const task = { area: "student", task: "homeworks" } as const;
  const plan = buildCattyResponsePlan("I am agree with you.", task);
  assert.equal(plan.localStudy, true);
  assert.doesNotMatch(buildCattyInput("I am agree with you.", [], task, plan), /I agree with you\./i);
});

test("the since/for lesson checks the next attempt and allows a retry", () => {
  const lesson = buildCattyResponsePlan("Qual a diferença entre since e for?", student);
  assert.equal(lesson.localStudy, true);
  assert.match(lesson.fallbackReply, /since Monday/);
  const history = [catty(lesson.fallbackReply)];
  const clue = getCattyStudyReply("since", history)!;
  assert.match(clue, /duração/);
  assert.match(getCattyStudyReply("for", [...history, user("since"), catty(clue)])!, /here for two years/);
});

test("corrections and quick exercises can avoid an external model", () => {
  for (const text of ["I have 15 years.", "I am agree.", "I am with hunger.", "Quero praticar", "I have two pen."]) {
    assert.equal(buildCattyResponsePlan(text, student).localStudy, true, text);
  }
  assert.match(buildCattyResponsePlan("I have two pen.", student).fallbackReply, /two pens/);
  assert.match(buildCattyResponsePlan("I'm hungry.", student, [user("I am with hunger.")]).fallbackReply, /That works/);
});

test("private WhatsApp practice uses local replies without calling the provider", async () => {
  let attempts = 0;
  const old = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "fake-for-offline-test";
  try {
    const reply = await generateWhatsappReply("I am agree with you.", [], async () => {
      attempts++;
      throw new Error("network blocked");
    });
    assert.match(reply, /I agree with you/);
    assert.equal(attempts, 0);
  } finally {
    if (old === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = old;
  }
});

test("tracks actual counts from OpenAI without recording personal information", () => {
  const summary = cattyUsageSummary("openai", "gpt-5.4-nano", {
    output_text: "private text", usage: { input_tokens: 120, input_tokens_details: { cached_tokens: 100 },
      output_tokens: 50, output_tokens_details: { reasoning_tokens: 20 }, total_tokens: 170 },
  });
  assert.deepEqual(summary, { channel: "ava", provider: "openai", model: "gpt-5.4-nano",
    input: 120, cached: 100, output: 50, total: 170 });
});

test("counts Gemini reasoning once and distinguishes missing usage from zero", () => {
  const summary = cattyUsageSummary("gemini", "gemini-3.5-flash", { modelVersion: "gemini-3.6-flash",
    usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 15, thoughtsTokenCount: 10, totalTokenCount: 65 } });
  assert.equal(summary.output, 25);
  assert.equal(summary.model, "gemini-3.6-flash");
  const missing = cattyUsageSummary("openai", "invalid-secret", { usage: { input_tokens: -1 } });
  assert.equal(missing.model, "other");
  assert.equal(missing.input, null);
  assert.equal(missing.total, null);
});
