import assert from "node:assert/strict";
import test from "node:test";
import { buildCattyResponsePlan, type CattyMessage } from "../catty";
import {
  CATTY_PRACTICE_TOPICS, getCattyPracticeReport, getCattyPracticeTurn, type CattyPracticeProgress,
} from "../catty-practice";

const started = new Date("2026-12-28T12:00:00Z");
const after = (days: number) => new Date(started.getTime() + days * 86_400_000);
const user = (text: string): CattyMessage => ({ from: "user", text });
const catty = (text: string): CattyMessage => ({ from: "catty", text });
const turn = (text: string, history: CattyMessage[] = [], progress: CattyPracticeProgress[] = [], now = started, studentLevel = "A1") =>
  getCattyPracticeTurn({ text, history, progress, now, studentLevel });

test("correct attempts advance by 1, 7 and 21 days, with no shortcut for repeated practice", () => {
  const first = turn("I am agree with you.").update!;
  assert.equal(first.topic, "agree");
  assert.equal(first.correct, 0);
  assert.equal(first.attempts, 1);
  const prompt = catty(turn("revisar", [], [first]).reply!);
  assert.match(prompt.text, /I ___ with you/);
  const today = turn("I agree with you.", [prompt], [first]).update!;
  assert.deepEqual(today.nextReviewAt, after(1));
  assert.equal(today.streak, 1);
  const early = turn("agree", [prompt], [today]).update!;
  assert.equal(early.streak, 1);
  assert.deepEqual(early.nextReviewAt, after(1));
  assert.match(turn("review", [], [today]).reply!, /caught up/);
  const tomorrow = turn("agree", [prompt], [today], after(1)).update!;
  assert.deepEqual(tomorrow.nextReviewAt, after(8));
  const later = catty(turn("revisar", [], [tomorrow], after(8)).reply!);
  assert.match(later.text, /She ___ with the plan/);
  const third = turn("agrees", [later], [tomorrow], after(8)).update!;
  assert.deepEqual(third.nextReviewAt, after(29));
  assert.equal(third.correct, 3);
  assert.equal(third.attempts, 4);
  const again = turn("agree", [later], [third], after(9)).update!;
  assert.equal(again.streak, 0);
  assert.deepEqual(again.nextReviewAt, after(9));
});

test("hints, unrelated messages and quoted prompts never earn credit", () => {
  const prompt = turn("quero praticar").reply!;
  assert.ok(prompt.includes("___"));
  const clue = turn("dica", [catty(prompt)]);
  assert.ok(clue.reply?.includes("___"));
  assert.equal(clue.update, undefined);
  assert.equal(turn("What does table mean?", [catty(prompt)]).update, undefined);
  assert.equal(turn("agree", [user(prompt)]).update, undefined);
  assert.equal(turn("agree", [catty(prompt), user("Outro tema"), catty("Ok!")]).update, undefined);
  assert.equal(turn("agree", [catty(clue.reply!)]).update?.correct, 1);
});

test("topic mastery can simplify the registered level without changing the profile", () => {
  const first = turn("Do she work here?").update!;
  const prompt = turn("Review", [], [first], started, "B1").reply!;
  assert.match(prompt, /How often/);
  const second = turn("does", [catty(prompt)], [first]);
  assert.match(second.reply!, /subject/);
  const easier = turn("Review", [], [second.update!], started, "B1").reply!;
  assert.match(easier, /___ she like music/);
  assert.match(turn("does", [catty(easier)], [second.update!]).reply!, /Does she like music/);
});

test("fixed topics recognize mistakes and subsequent corrections without copying private details", () => {
  const fixtures = [
    ["I am agree.", "I agree."], ["I have 15 years.", "I am 15."],
    ["I am with hunger.", "I'm hungry."], ["I go to school yesterday.", "I went to school yesterday."],
    ["I've lived here since two years.", "I've lived here for two years."],
    ["Do he like sports?", "Does he like sports?"], ["Did she went?", "Did she go?"],
  ];
  assert.equal(CATTY_PRACTICE_TOPICS.length, fixtures.length);
  for (const [mistake, fixed] of fixtures) {
    const progress = turn(mistake).update!;
    assert.ok(progress, mistake);
    const result = turn(fixed, [user(mistake), catty("Try again.")], [progress]);
    assert.equal(result.update?.correct, 1, fixed);
    assert.equal(result.update?.topic, progress.topic);
    assert.ok(!JSON.stringify(progress).includes(mistake));
  }
});

test("reports project aggregate fields and only known topics, sorted by due date", () => {
  const item = turn("I am agree.").update!;
  const rows = [
    { ...item, topic: "age", studentId: "private", nextReviewAt: after(3), correct: 1 },
    item, { ...item, topic: "private" },
  ];
  const result = getCattyPracticeReport(rows, started);
  assert.equal(result.due, 1);
  assert.equal(result.correct, 1);
  assert.equal(result.attempts, 2);
  assert.equal(result.topics[0].topic, "agree");
  assert.ok(!JSON.stringify(result).includes("private"));
  assert.match(turn("Meu progresso", [], rows).reply!, /1\/2 acertos.*Agree/);
  assert.match(turn("My progress").reply!, /weekly challenge/);
});

test("the weekly challenge rotates on Monday at midnight in São Paulo", () => {
  const run = (iso: string) => turn("Desafio da semana", [], [], new Date(iso)).reply;
  const monday = run("2026-12-28T03:00:00Z");
  assert.ok(monday?.includes("___"));
  assert.notEqual(monday, run("2026-12-28T02:59:59Z"));
  assert.equal(monday, run("2027-01-04T02:59:59Z"));
  assert.notEqual(monday, run("2027-01-04T03:00:00Z"));
  assert.match(turn("Weekly challenge").reply!, /Fill in the blank/);
});

for (const [pt, en, answer, next] of [
  ["restaurante", "restaurant", "A sandwich, please.", "For here."],
  ["aeroporto", "airport", "An aisle seat.", "Yes, just one bag."],
  ["hotel", "hotel", "Two nights.", "No, thank you."],
  ["entrevista", "interview", "I'm good at drawing.", "I could design a poster."],
  ["cotidiano", "daily life", "I read a book.", "Every day."],
]) {
  test("guided conversation in Portuguese and English at " + en, () => {
    const start = turn("Simular " + pt);
    assert.match(start.reply!, /Simulação.*\n.+\n.+\nExperimente/);
    const first = catty(turn("Role-play " + en, [], [], started, "C1").reply!);
    assert.match(first.text, /Add a reason/);
    const hint = turn("hint", [first]);
    assert.match(hint.reply!, /Try “/);
    const second = turn(answer, [catty(hint.reply!)]);
    assert.match(second.reply!, /Role-play/);
    assert.notEqual(second.reply, first.text);
    assert.match(turn(next, [catty(second.reply!)]).reply!, /Now try/);
    assert.match(turn("stop", [first]).reply!, /break/);
    assert.equal(turn("Mudar de assunto", [first]).reply, undefined);
    assert.equal(second.update, undefined);
  });
}

test("existing café and since/for follow-ups remain available", () => {
  assert.match(turn("E se fossem dois?", [user("Como pedir café em inglês?")]).reply!, /two coffees/);
  const prompt = turn("Qual a diferença entre since e for?").reply!;
  assert.match(turn("since", [catty(prompt)]).reply!, /duração/);
  assert.match(turn("for", [catty(prompt)]).reply!, /here for two years/);
});

test("local dictionary accepts different requests and keeps unrecognized text out of replies", () => {
  assert.match(turn("Como traduzo 'balcony'?").reply!, /sacada/);
  assert.match(turn("Qual é o significado de “lecture”?").reply!, /palestra/);
  assert.match(turn("O que quer dizer mayor em português?").reply!, /prefeito/);
  assert.match(turn("Traduza a palavra attend.").reply!, /frequentar/);
  assert.equal(turn("O que significa exit ou push?").reply, undefined);
  assert.equal(turn("Traduza para português “meu contato privado”").reply, undefined);
  assert.equal(turn("Traduza constructor").reply, undefined);
});

test("correction requests preserve homework guard and normal grammar plans", () => {
  const student = { area: "student" } as const;
  const live = buildCattyResponsePlan("Corrija minha frase, sem mudar o sentido: I likes tea.", student);
  assert.equal(live.localStudy, true);
  assert.match(live.fallbackReply, /I like tea/);
  const homework = { area: "student", task: "responder-homework" } as const;
  assert.doesNotMatch(buildCattyResponsePlan("Corrija esta frase. She like rice.", homework).fallbackReply, /She likes rice/);
  assert.doesNotMatch(buildCattyResponsePlan("Traduza a palavra lecture.", homework).fallbackReply, /palestra/);
});
