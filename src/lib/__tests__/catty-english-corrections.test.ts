import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCattyResponsePlan } from "../catty";

const corrections = [
  ["I am agree with you.", "I agree with you."],
  ["I'm agree with you.", "I agree with you."],
  ["I’m not agree with you.", "I do not agree with you."],
  ["She is agree with me.", "She agrees with me."],
  ["He's not agree.", "He does not agree."],
  ["We are agree.", "We agree."],
  ["They're agree with us.", "They agree with us."],
  ["I am with hunger.", "I am hungry."],
  ["I'm with hunger.", "I am hungry."],
  ["I have hunger.", "I am hungry."],
  ["She has thirst.", "She is thirsty."],
  ["We're with sleep.", "We are sleepy."],
  ["I have 15 years.", "I am 15 years old."],
  ["I have 15 years old.", "I am 15 years old."],
  ["I've got fifteen years.", "I am fifteen years old."],
  ["She has 15 years.", "She is 15 years old."],
  ["He have 15 years old.", "He is 15 years old."],
  ["My brother has 1 year.", "My brother is 1 year old."],
  ["My sister have 12 years old.", "My sister is 12 years old."],
  ["They have twenty-one years.", "They are twenty-one years old."],
  ["corrige: I am agree with you.", "I agree with you."],
  ["I likes chocolate.", "I like chocolate."],
  ["She like chocolate.", "She likes chocolate."],
  ["I go to school yesterday.", "I went to school yesterday."],
  ["I have two book.", "I have two books."],
  ["There are many book.", "There are many books."],
] as const;

for (const [input, expected] of corrections) {
  test(`Catty corrige ${input}`, () => {
    const plan = buildCattyResponsePlan(input);
    assert.equal(plan.correction?.correctedSentence, expected);
    assert.notEqual(plan.correction?.correctedSentence, input);
    assert.doesNotMatch(plan.fallbackReply, /good sentence/i);
    assert.match(plan.fallbackReply, /English tip:/);
    assert.match(plan.fallbackReply, /Em portugues:/);
  });
}

for (const input of [
  "I agree with you.",
  "She agrees with me.",
  "I am hungry.",
  "I'm hungry.",
  "She is thirsty.",
  "We're sleepy.",
  "I am 15 years old.",
  "I'm fifteen years old.",
  "I have 15 years of experience.",
  "I've got 15 years of experience.",
  "She has 15 years of experience.",
  "I have 15 years left.",
  "I have two books.",
  "I have 1 book.",
  "I have two sheep.",
  "There are many books.",
  "I have a cold.",
  "I have a hunger for knowledge.",
  "I am with hungry friends.",
  "We are agreed on the plan.",
  "I am agreeing with you.",
]) {
  test(`Catty preserva ${input}`, () => {
    assert.equal(buildCattyResponsePlan(input).correction, undefined);
  });
}

test("idade recebe explicacao de idade e nao diagnostico de plural", () => {
  const correction = buildCattyResponsePlan("I have 15 years.").correction;
  assert.ok(correction);
  assert.match(correction.englishTip, /age/);
  assert.match(correction.portugueseTip, /idade/);
  assert.doesNotMatch(correction.englishTip, /plural/);
});

for (const input of ["I am agree with you.", "I am with hunger.", "I have 15 years."]) {
  test(`homework recebe somente pista para ${input}`, () => {
    const plan = buildCattyResponsePlan(input, { area: "student", task: "homework" });
    assert.ok(plan.correction);
    assert.doesNotMatch(plan.fallbackReply, /Better:|good sentence/i);
    assert.equal(plan.fallbackReply.includes(plan.correction.correctedSentence), false);
    assert.equal(plan.correction.homeworkExplanation.includes(plan.correction.correctedSentence), false);
    assert.match(plan.fallbackReply, /pista|tentativa|exercicio/i);
  });
}

test("pedido de gabarito no homework continua recebendo somente pistas", () => {
  const plan = buildCattyResponsePlan(
    'Me dê a resposta pronta do homework: "I am agree with you."',
    { area: "student", task: "homework" },
  );
  assert.doesNotMatch(plan.fallbackReply, /Better:|I agree with you\./);
});
