import assert from "node:assert/strict";
import test from "node:test";
import { assessSpeaking, speakingFeedback, speakingIndex, speakingTurns, speakingError } from "../catty-speaking";

test("pronúncia aceita apenas os IDs dos exercícios e oferece pergunta, tradução e dica", () => {
  assert.equal(new Set(speakingTurns.map(turn => turn.id)).size, speakingTurns.length);
  for (const [index, turn] of speakingTurns.entries()) {
    assert.match(turn.id, /^[a-z-]+$/);
    assert.equal(speakingIndex(turn.id), index);
    assert.ok(turn.title && turn.questionMeaning && turn.meaning && turn.tip);
    assert.equal(assessSpeaking(turn.line, turn.line).kind, "complete");
  }
  for (const value of [undefined, "", ["hotel", "work"], "__proto__", "hotel?x=1", "/ava/admin"]) {
    assert.equal(speakingIndex(value), 0);
  }
});

test("pronúncia compara contrações, hesitações, hífen e números sem apagar informação", () => {
  for (const [line, heard] of [
    ["I'm flying to New York.", "Um, I am flying to New York!"],
    ["I'm flying to New York.", "Im flying to New York"],
    ["I'd like to check in.", "I’d like to check-in."],
    ["I'd like to check in.", "I would like to checkin."],
    ["I work well with people.", "I work, uh, well with people."],
    ["Two tickets, please.", "2 tickets please"],
  ]) assert.equal(assessSpeaking(line, heard).kind, "complete", heard);
  assert.equal(assessSpeaking("I work well with people.", "I work well with 5 people.").kind, "extra");
  assert.equal(assessSpeaking("Two tickets, please.", "3 tickets please").kind, "changed");
  assert.equal(assessSpeaking("I am ready.", "I am not ready.").kind, "extra");
  assert.equal(assessSpeaking("I am ready.", "I am ready now.").kind, "extra");
  assert.equal(assessSpeaking("I am ready.", "I am ready" + " ".repeat(300) + "now").kind, "long");
});

test("pronúncia localiza a primeira diferença e mostra somente palavras do exercício", () => {
  const target = "I work well with people.";
  const missed = assessSpeaking(target, "I work with people.");
  assert.equal(missed.kind, "missing");
  assert.equal(missed.focus, "work well with");
  const changed = assessSpeaking(target, "I walk well with people.");
  assert.equal(changed.kind, "changed");
  assert.equal(changed.focus, "I work well");
  assert.equal(assessSpeaking(target, "I work well with").kind, "missing");
  assert.equal(assessSpeaking(target, "I work work well with people.").kind, "extra");
  assert.match(speakingFeedback(target, "Um... uh..."), /microfone/);
  assert.doesNotMatch(JSON.stringify(assessSpeaking(target, "I sent segredo@example.org")), /segredo|example|sent/);
});

test("pronúncia distingue silêncio, permissão, dispositivo e indisponibilidade sem ecoar erros", () => {
  assert.match(speakingError("no-speech"), /ouvi/);
  assert.match(speakingError("NotAllowedError"), /permissão/);
  assert.match(speakingError("NotFoundError"), /microfone/);
  assert.match(speakingError("language-not-supported"), /local/);
  assert.doesNotMatch(speakingError("detalhes privados"), /privados|permissão/);
});
