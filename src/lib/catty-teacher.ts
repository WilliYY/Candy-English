import { z } from "zod";
import { CATTY_PRACTICE_TOPICS, getCattyPracticeReport } from "./catty-practice";
import { createTeacherMaterial, teachingBand, teachingLevels } from "./catty-teacher-material";
import { getPrisma } from "./prisma";

export const teacherPracticeQuery = z.object({
  student: z.string().regex(/^[a-z0-9_-]{0,80}$/i).optional(),
  topic: z.string().max(32).refine((id) => !id || CATTY_PRACTICE_TOPICS.some((t) => t.id === id)).optional(),
  level: z.enum(["", "basic", "intermediate", "advanced"]).optional(),
  version: z.string().regex(/^[0-5]$/).optional(),
});

export type TeacherPracticeStore = Pick<ReturnType<typeof getPrisma>, "user" | "cattyPractice">;
const activeStudent = {
  role: "STUDENT" as const, isActive: true, deletedAt: null, studentProfile: { isNot: null },
};
const schoolDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

export async function getTeacherPractice(
  actor: { id: string; role: string },
  filters: z.infer<typeof teacherPracticeQuery>,
  store: TeacherPracticeStore = getPrisma(),
  now = new Date(),
) {
  if (actor.role !== "ADMIN" && actor.role !== "TEACHER") return null;
  const authorized = await store.user.findFirst({
    where: { id: actor.id, role: actor.role, isActive: true, deletedAt: null },
    select: { id: true },
  });
  if (!authorized) return null;

  const [students, totals] = await Promise.all([
    store.user.findMany({
      where: activeStudent,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true, studentProfile: { select: { level: true } } },
    }),
    store.cattyPractice.groupBy({
      by: ["topic"], where: { user: activeStudent }, _sum: { attempts: true, correct: true },
    }),
  ]);
  const selected = students.find((student) => student.id === filters.student);
  const progress = selected ? await store.cattyPractice.findMany({
    where: { userId: selected.id, user: activeStudent },
    select: {
      topic: true, attempts: true, correct: true, streak: true,
      lastPracticedAt: true, nextReviewAt: true,
    },
  }) : [];
  const report = getCattyPracticeReport(progress, now);
  const frequent = CATTY_PRACTICE_TOPICS.flatMap(({ id, label }) => {
    const aggregate = totals.find((row) => row.topic === id)?._sum;
    const attempts = aggregate?.attempts ?? 0;
    const errors = attempts - (aggregate?.correct ?? 0);
    return errors > 0 ? [{ id, label, errors, attempts }] : [];
  }).sort((a, b) => b.errors - a.errors).slice(0, 3);
  const topics = report.topics.map((row) => ({
    id: row.topic, label: row.label, attempts: row.attempts, correct: row.correct,
    errors: row.attempts - row.correct, streak: row.streak, due: row.due,
    lastPractice: schoolDate.format(row.lastPracticedAt), review: schoolDate.format(row.nextReviewAt),
  }));
  const focus = topics.find((t) => t.due) ?? [...topics].sort((a, b) => b.errors - a.errors)[0];
  const topic = filters.topic || focus?.id || frequent[0]?.id || CATTY_PRACTICE_TOPICS[0].id;
  const level = filters.level || teachingBand(selected?.studentProfile?.level ?? null);
  const version = Number(filters.version ?? 0);
  return {
    students: students.map(({ id, name }) => ({ id, name })),
    student: selected ? { id: selected.id, name: selected.name } : null,
    unavailable: Boolean(filters.student && !selected),
    frequent,
    report: { attempts: report.attempts, correct: report.correct, due: report.due, topics },
    levels: teachingLevels, choices: CATTY_PRACTICE_TOPICS, topic, level, version,
    material: createTeacherMaterial(topic, level, version, now),
  };
}
