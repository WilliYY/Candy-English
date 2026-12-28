import assert from "node:assert/strict";
import test from "node:test";
import { CATTY_PRACTICE_TOPICS } from "../catty-practice";
import { getTeacherPractice, teacherPracticeQuery, type TeacherPracticeStore } from "../catty-teacher";
import { createTeacherMaterial, teachingBand, teachingLevels } from "../catty-teacher-material";

const now = new Date("2026-12-28T03:00:00Z");
const actor = { id: "teacher", role: "TEACHER" };
const activeStudent = { role: "STUDENT", isActive: true, deletedAt: null, studentProfile: { isNot: null } };

test("gerador cobre os sete temas, três níveis e seis séries sem chamadas externas", () => {
  assert.equal(CATTY_PRACTICE_TOPICS.length, 7);
  for (const { id } of CATTY_PRACTICE_TOPICS) {
    for (const level of teachingLevels) {
      const variants = new Set<string>();
      for (let version = 0; version < 6; version++) {
        const material = createTeacherMaterial(id, level.id, version, now);
        assert.equal(new Set(material.questions.map((q) => q.prompt)).size, 3);
        assert.ok(material.questions.every((q) => q.prompt !== q.solution && !q.solution.includes("___")));
        assert.ok(material.questions.every((q) => q.prompt.includes("___") === (level.id !== "advanced")));
        variants.add(material.questions[0].prompt);
      }
      assert.equal(variants.size, 6);
    }
  }
  assert.equal(teachingBand("Intermediário"), "intermediate");
  assert.equal(teachingBand("C2"), "advanced");
  assert.equal(teachingBand(null), "basic");
});

test("desafio semanal muda apenas na virada de segunda em São Paulo", () => {
  const challenge = (when: Date) => createTeacherMaterial("since-for", "basic", 0, when).challenge;
  assert.notEqual(challenge(new Date(now.getTime() - 1)), challenge(now));
  assert.equal(challenge(new Date(now.getTime() + 6 * 86400000)), challenge(now));
});

test("controle de filtros rejeita arrays, IDs inválidos e seleções estranhas", () => {
  for (const invalid of [{ topic: "constructor" }, { level: "admin" }, { student: ["a", "b"] },
    { student: "a\n" }, { student: "x".repeat(81) }, { version: "-1" }, { version: "6" }]) {
    assert.equal(teacherPracticeQuery.safeParse(invalid).success, false);
  }
});

test("sem leitura pedagógica para estudante, conta inativa ou papel desatualizado", async () => {
  let lookedUp = 0;
  const denied = { user: { findFirst: async ({ where }: { where: unknown }) => {
    assert.deepEqual(where, { id: "teacher", role: "TEACHER", isActive: true, deletedAt: null });
    lookedUp++;
    return null;
  } } } as unknown as TeacherPracticeStore;
  assert.equal(await getTeacherPractice({ ...actor, role: "STUDENT" }, {}, denied), null);
  assert.equal(lookedUp, 0);
  assert.equal(await getTeacherPractice(actor, {}, denied), null);
  assert.equal(lookedUp, 1);
});

function exampleStore() {
  return {
    user: {
      findFirst: async () => ({ id: actor.id }),
      findMany: async ({ where, select }: { where: unknown; select: unknown }) => {
        assert.deepEqual(where, activeStudent);
        assert.deepEqual(select, { id: true, name: true, studentProfile: { select: { level: true } } });
        return [{ id: "one", name: "Aluno fictício", studentProfile: { level: "B1" }, email: "privado" }];
      },
    },
    cattyPractice: {
      groupBy: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { user: activeStudent });
        return [
          { topic: "agree", _sum: { attempts: 3, correct: 1 } },
          { topic: "do-does", _sum: { attempts: 8, correct: 3 } },
          { topic: "privado", _sum: { attempts: 900, correct: 0 } },
        ];
      },
      findMany: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { userId: "one", user: activeStudent });
        return [
          { topic: "age", attempts: 4, correct: 3, streak: 2, nextReviewAt: new Date(now.getTime() + 1000), lastPracticedAt: now },
          { topic: "agree", attempts: 2, correct: 1, streak: 0, nextReviewAt: now, lastPracticedAt: now, text: "privado" },
        ];
      },
    },
  } as unknown as TeacherPracticeStore;
}

test("relatório orienta por revisão pendente e filtra campos privados, inclusive no app", async () => {
  for (const role of ["ADMIN", "TEACHER"]) {
    const data = await getTeacherPractice({ ...actor, role }, { student: "one" }, exampleStore(), now);
    assert.ok(data);
    assert.deepEqual(data.frequent.map((t) => t.errors), [5, 2]);
    assert.equal(data.report.attempts, 6);
    assert.equal(data.report.correct, 4);
    assert.equal(data.report.due, 1);
    assert.equal(data.report.topics[1].streak, 2);
    assert.equal(data.topic, "agree");
    assert.equal(data.level, "intermediate");
    assert.equal(JSON.stringify(data).includes("privado"), false);
  }
});

test("escolher aluno indisponível nunca consulta o progresso de outro estudante", async () => {
  const data = await getTeacherPractice(actor, { student: "other" }, exampleStore(), now);
  assert.ok(data);
  assert.equal(data.student, null);
  assert.equal(data.unavailable, true);
  assert.equal(data.report.attempts, 0);
  assert.equal(data.topic, "do-does");
});
