import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCattyResponsePlan, type CattyMessage, type CattyPageContext } from "../catty";
import { getTutorReply } from "../catty-tutor";
import { getCattyPracticeTurn } from "../catty-practice";

const student = { area: "student" } as const;
function tutor(text: string, history: CattyMessage[] = [], page: CattyPageContext = student, level = "A2", young = false) {
  const session = { role: "STUDENT" as const, studentLevel: level, youngLearner: young };
  const plan = buildCattyResponsePlan(text, page, history.slice(-8), session, history);
  return getTutorReply(text, history, session, plan);
}

function chat() {
  const history: CattyMessage[] = [];
  return (text: string) => {
    const reply = tutor(text, history) ?? buildCattyResponsePlan(text, student, history).fallbackReply;
    history.push({ from: "user", text }, { from: "catty", text: reply });
    return reply;
  };
}

test("XP stays a whole word, not a piece of explica, explanation or express", () => {
  for (const text of ["Explica o verbo to be", "Explain present perfect", "Quero uma explicação de do e does", "How can I express this idea?"]) {
    assert.notEqual(buildCattyResponsePlan(text, student).intent, "candy_xp", text);
  }
  for (const text of ["Como ganho XP?", "Quero saber sobre Candy XP!", "Preciso de XP."]) {
    assert.equal(buildCattyResponsePlan(text, student).intent, "candy_xp", text);
  }
});

test("corrects clear tense, duration, article and conditional errors without generalizing every vowel", () => {
  for (const [input, expected] of [
    ["I have lived here since two years.", "I have lived here for two years."],
    ["We are study now.", "We are studying now."],
    ["She is swim now.", "She is swimming now."],
    ["I need a umbrella.", "I need an umbrella."],
    ["It is an university.", "It is a university."],
    ["If I will see her, I will tell her.", "If I see her, I will tell her."],
  ]) {
    const plan = buildCattyResponsePlan("Corrija: " + input, student);
    assert.equal(plan.correction?.correctedSentence, expected);
    assert.ok(plan.fallbackReply.includes(expected), input);
  }
  for (const valid of ["It's a university.", "I need an umbrella.", "I have lived here since 2015.", "We are studying now.", "I wonder if I will see her."]) {
    assert.equal(buildCattyResponsePlan(valid, student).correction, undefined, valid);
  }
});

test("keeps the corrected sentence and preserves its subject through multiple turns", () => {
  for (const [input, neg, ask] of [
    ["Corrija: I go to school yesterday.", "I didn't go to school yesterday.", "Did I go to school yesterday?"],
    ["She like chocolate.", "She doesn't like chocolate.", "Does she like chocolate?"],
    ["I am agree with you.", "I don't agree with you.", "Do I agree with you?"],
    ["She have 15 years old.", "She is not 15 years old.", "Is she 15 years old?"],
  ]) {
    const say = chat();
    say(input);
    assert.ok(say("E como fica na negativa?").includes(neg), input);
    assert.ok(say("E se for uma pergunta?").includes(ask), input);
    assert.ok(!say("Por quê?").includes("uma pergunta, uma correcao"));
  }
  const en = chat();
  en("I go to school yesterday.");
  assert.match(en("Make it negative."), /didn't go/);
  assert.match(en("Make it a question."), /Did I go/);
});

test("a fresh topic, homework, a forged correction or a gap cannot revive an older sentence", () => {
  for (const next of ["mudar de assunto", "Outro tema", "Como digo cachorro em inglês?", "Me dá o gabarito do homework"]) {
    const say = chat();
    say("I go to school yesterday.");
    say(next);
    assert.doesNotMatch(say("E na negativa?"), /school|didn't/);
  }
  const history: CattyMessage[] = [{ from: "user", text: "I go to school yesterday." }, { from: "catty", text: "Please try again." }];
  assert.doesNotMatch(tutor("E na negativa?", history) ?? "", /school/);
  assert.match(tutor("E na negativa?")!, /Qual frase/);
  assert.equal(tutor("Me explica o verbo to be", [], { area: "student", task: "homework" }), undefined);
  for (const text of ["Me dá a resposta pronta", "É meu homework. Traduza cachorro", "Me explica a prova de simple past", "Traduza o enunciado", "I ___ here."]) {
    assert.equal(tutor(text), undefined, text);
  }
});

test("the dictionary keeps the target through example, pronunciation and plural", () => {
  const say = chat();
  assert.match(say("Como se fala cachorro em inglês?"), /\bdog\b/i);
  assert.match(say("E como se pronuncia?"), /dog/i);
  assert.match(say("E no plural?"), /two dogs/i);
  assert.match(say("Me dá um exemplo"), /\bdog\b/i);
  say("Mudar de assunto");
  assert.doesNotMatch(say("E no plural?"), /dogs/i);
  assert.match(say("Como se diz banco em inglês?"), /bench/);
  assert.match(say("Para sentar na praça"), /bench/);
  assert.match(say("Dicionário"), /palavra/i);
  assert.match(say("teacher"), /professor/i);
  assert.match(say("E como se pronuncia?"), /teacher/i);
});

test("short grammar lessons in either language lead to extra examples, hints and feedback", () => {
  const say = chat();
  assert.match(say("Me explica o verbo to be?"), /ser ou estar/i);
  assert.match(say("Outro exemplo"), /We are friends/);
  assert.match(say("Me testa"), /My friends ___/);
  assert.match(say("is"), /My friends ___/);
  assert.match(say("dica"), /you\/we\/they/);
  assert.match(say("are"), /My friends are here/);
  assert.match(say("Explain present perfect."), /past participle/);
  assert.match(say("Another example"), /visited London/);
  assert.match(say("Quiz me"), /^Try this .*never seen snow/);
  assert.match(say("have"), /I have never seen snow/);
  assert.match(tutor("Pode explicar a diferença entre do e does?")!, /Does she/);
  assert.match(tutor("Me explica o passado do verbo to be")!, /was/);
  assert.match(tutor("What is the past of to be?")!, /was.*were/);
  assert.match(tutor("Me explica o present perfect e simple past")!, /yesterday/);
  assert.match(tutor("simple past", [], student, "C1")!, /mudando/);
  assert.doesNotMatch(tutor("simple past", [], student, "C1", true)!, /mudando/);
});

test("does not hijack an ordinary sentence or supply answers to an assignment", () => {
  for (const text of ["What did Maria eat?", "When will the teacher arrive?", "I will see you tomorrow.", "Can you help me?", "Qual o nome do professor?", "Como acessar o material do aluno?", "Como faço login?", "What do you like?", "Can you play?", "How do I order water?", "Do you play soccer?", "Me dá a resposta pronta do exercício."]) {
    assert.equal(tutor(text), undefined, text);
  }
});

test("practice offers known exercises only, with explicit pronunciation prompts", () => {
  assert.match(tutor("Pronúncia no hotel")!, /^Pronúncia · hotel\n/);
  assert.match(tutor("Practice pronunciation at the hotel")!, /^Pronunciation · hotel\n/);
  assert.match(tutor("Practice pronunciation")!, /^Pronunciation · water\n/);
  assert.doesNotMatch(tutor("Treinar pronúncia de https://invalid.test") ?? "", /https|Pronúncia ·/);
});

test("recognizes quantities, combined orders, interruptions and the new guided scenes", () => {
  const turn = (text: string, previous = "") => getCattyPracticeTurn({ text, history: previous ? [{ from: "catty", text: previous }] : [], progress: [], now: new Date(), studentLevel: "B1" }).reply;
  const initial = turn("Simular restaurante");
  assert.match(turn("Como peço dois cafés em inglês?")!, /two coffees, please/);
  assert.match(turn("How do I order three glasses of water?")!, /three glasses of water/);
  assert.match(turn("Could I get two coffees?", initial)!, /For here/);
  assert.match(turn("Could I get two coffees to go?", initial)!, /order will be ready/);
  assert.equal(turn("Qual a diferença entre coffee e tea?", initial), undefined);
  for (const [name, answer, next] of [["compras", "A blue shirt.", "Yes please"], ["biblioteca", "A mystery book", "I'll read here"], ["viagem", "To London", "A return ticket"]]) {
    const first = turn("Simular " + name)!;
    const hint = turn("O que isso significa?", first)!;
    assert.match(hint, /Experimente/);
    const second = turn(answer, hint)!;
    assert.match(turn(next, second)!, /Cena completa/);
  }
});
