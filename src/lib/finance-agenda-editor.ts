import { createHash } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { agendaDateKey } from "@/lib/agenda-time-change";
import { acquireTransactionAdvisoryLock } from "@/lib/postgres-advisory-lock";
import { getPrisma } from "@/lib/prisma";
import { isSchoolYear } from "@/lib/school-year";

const periodSchema = z.object({
  studentId: z.string().trim().min(1).max(200),
  year: z.number().int().refine(isSchoolYear),
  month: z.number().int().min(1).max(12),
}).strict();
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const changeSchema = periodSchema.extend({
  version: z.string().regex(/^[a-f0-9]{64}$/),
  time: timeSchema,
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7)
    .refine(days => new Set(days).size === days.length),
  applyMonth: z.boolean(),
}).strict();

type Period = z.infer<typeof periodSchema>;
type Change = z.infer<typeof changeSchema>;
type Options = { store?: Pick<ReturnType<typeof getPrisma>, "$transaction">; now?: Date };
type Tx = Prisma.TransactionClient;

export class FinanceAgendaError extends Error {}

const conflict = "A agenda mudou. Reabra a ficha e confira os horários antes de salvar.";

async function loadAgenda(tx: Tx, actorId: string, period: Period, today: string, lock: boolean) {
  const actor = await tx.user.findFirst({
    where: { id: actorId, role: "ADMIN", isActive: true }, select: { id: true },
  });
  if (!actor) throw new FinanceAgendaError("Acesso administrativo indisponível.");
  const { studentId, year, month } = period;
  if (lock) {
    const link = await tx.financialStudent.findUnique({ where: { id: studentId }, select: { studentProfileId: true } });
    if (!link?.studentProfileId) return null;
    // Mesmo lock da Secretaria. O serviço geral também escreveria no Financeiro.
    await acquireTransactionAdvisoryLock(tx, `student-administrative-linkage:${link.studentProfileId}`);
    await tx.$queryRaw`SELECT "id" FROM "AgendaStudent" WHERE "studentProfileId" = ${link.studentProfileId} FOR UPDATE`;
    const linked = await tx.$queryRaw<{ id: string }[]>`
      SELECT f."id" FROM "FinancialStudent" f
      JOIN "StudentProfile" p ON p."id" = f."studentProfileId"
      JOIN "User" u ON u."id" = p."userId"
      WHERE f."id" = ${studentId} AND p."id" = ${link.studentProfileId} FOR SHARE OF f, p, u`;
    if (!linked.length) throw new FinanceAgendaError(conflict);
  }
  const finance = await tx.financialStudent.findUnique({
    where: { id: studentId },
    select: { studentProfile: { select: {
      id: true, unit: true, studentPhone: true,
      user: { select: { name: true, phone: true, role: true, isActive: true } },
      agendaStudent: { select: {
        id: true, isActive: true, weekdayMask: true, defaultTime: true, updatedAt: true,
      } },
    } } },
  });
  const profile = finance?.studentProfile;
  if (!profile?.user.isActive || profile.user.role !== "STUDENT") return null;
  const student = profile.agendaStudent;
  if (student && !student.isActive) return null;
  // Um nome parecido nunca autoriza vincular ou duplicar um cadastro legado.
  if (!student && await tx.agendaStudent.findFirst({
    where: { unit: profile.unit, name: { equals: profile.user.name, mode: "insensitive" } },
    select: { id: true },
  })) return null;

  if (lock && student) {
    await tx.$queryRaw`SELECT "id" FROM "AgendaLesson" WHERE "studentId" = ${student.id}
      AND "year" = ${year} AND "month" = ${month} AND "isActive" ORDER BY "id" FOR UPDATE`;
  }
  const lessons = student ? await tx.agendaLesson.findMany({
    where: { studentId: student.id, year, month, isActive: true },
    orderBy: [{ date: "asc" }, { id: "asc" }],
    select: {
      id: true, date: true, time: true, status: true, updatedAt: true, isMakeup: true, notes: true,
      _count: { select: { makeupLessons: true } },
    },
  }) : [];
  const monthKey = `${year}-${String(month).padStart(2, "0")}`;
  const rows = lessons.map(lesson => {
    const day = agendaDateKey(lesson.date);
    return {
      ...lesson, day,
      editable: day >= today && day.startsWith(monthKey + "-") && !lesson.isMakeup &&
        lesson.status === "SCHEDULED" && !lesson._count.makeupLessons,
    };
  });
  const version = createHash("sha256").update(JSON.stringify([
    studentId, profile.id, monthKey, today, student?.id, student?.updatedAt,
    rows.map(row => [row.id, row.updatedAt, row._count.makeupLessons]),
  ])).digest("hex");
  const fields = {
    version,
    time: timeSchema.safeParse(student?.defaultTime).data ?? null,
    weekdays: [0, 1, 2, 3, 4, 5, 6].filter(day => ((student?.weekdayMask ?? 0) & (1 << day)) !== 0),
    scheduledCount: rows.filter(row => row.editable).length,
    canEdit: monthKey >= today.slice(0, 7),
  };
  return { profile, student, fields, rows, today };
}

type Schedule = NonNullable<Awaited<ReturnType<typeof loadAgenda>>>;

export async function getFinanceAgenda(actorId: string, input: Period, options: Options = {}) {
  const period = periodSchema.safeParse(input);
  if (!period.success) throw new FinanceAgendaError("Revise o aluno e o mês da agenda.");
  return (options.store ?? getPrisma()).$transaction(async tx => {
    const schedule = await loadAgenda(tx, actorId, period.data, agendaDateKey(options.now ?? new Date()), false);
    return schedule?.fields ?? null;
  });
}

function planMonth({ rows, today }: Schedule, change: Change) {
  const { year, month, weekdays, time } = change;
  const dates = new Map<string, Date>();
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let day = 1; day <= lastDay; day++) {
    const date = new Date(Date.UTC(year, month - 1, day, 12));
    const key = agendaDateKey(date);
    if (key >= today && weekdays.includes(date.getUTCDay())) dates.set(key, date);
  }
  const update: string[] = [];
  const retire: string[] = [];
  const occupied = new Set(rows.filter(row => !row.editable && row.time === time).map(row => row.day));
  const regular = new Set<string>();
  for (const row of rows) {
    if (row.isMakeup || row.day < today) continue;
    if (regular.has(row.day)) {
      throw new FinanceAgendaError("Há mais de uma aula regular no mesmo dia. Ajuste as aulas separadamente na Agenda.");
    }
    regular.add(row.day);
    if (!row.editable) {
      dates.delete(row.day);
    } else if (!dates.has(row.day)) {
      if (row.notes?.trim()) throw new FinanceAgendaError("Uma aula que sairia da rotina tem observações. Revise-a na Agenda.");
      retire.push(row.id);
    } else {
      if (row.time !== time) update.push(row.id);
    }
  }
  for (const day of dates.keys()) {
    if (occupied.has(day)) throw new FinanceAgendaError("Já existe outra aula nesse dia e horário. Confira a Agenda.");
    if (regular.has(day)) dates.delete(day);
  }
  return { update, retire, create: [...dates.values()] };
}

export async function saveFinanceAgenda(actorId: string, input: unknown, options: Options = {}) {
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) throw new FinanceAgendaError("Revise o horário e selecione os dias da semana.");
  const change = parsed.data;
  return (options.store ?? getPrisma()).$transaction(async tx => {
    const schedule = await loadAgenda(tx, actorId, change, agendaDateKey(options.now ?? new Date()), true);
    if (!schedule) throw new FinanceAgendaError("Confira o vínculo do aluno com a Agenda.");
    const { student, profile, fields } = schedule;
    if (!fields.canEdit) throw new FinanceAgendaError("Escolha o mês atual ou um mês futuro.");
    if (fields.version !== change.version) throw new FinanceAgendaError(conflict);
    const { year, month, time, weekdays, applyMonth } = change;
    const { create, update, retire } = applyMonth ? planMonth(schedule, change) : { create: [], update: [], retire: [] };
    const weekdayMask = weekdays.reduce((mask, day) => mask | (1 << day), 0);
    if (!create.length && !update.length && !retire.length &&
      student?.defaultTime === time && student.weekdayMask === weekdayMask) {
      return { message: "A rotina já está atualizada." };
    }
    const data = { defaultTime: time, weekdayMask };
    const agenda = student
      ? await tx.agendaStudent.update({ where: { id: student.id }, data, select: { id: true } })
      : await tx.agendaStudent.create({ data: {
        ...data, studentProfileId: profile.id, name: profile.user.name,
        phone: profile.studentPhone ?? profile.user.phone, unit: profile.unit,
      }, select: { id: true } });
    for (const [ids, changes] of [[update, { time }], [retire, { isActive: false }]] as const) {
      if (!ids.length) continue;
      const result = await tx.agendaLesson.updateMany({
        where: { id: { in: ids }, studentId: agenda.id, year, month, isActive: true, status: "SCHEDULED", isMakeup: false },
        data: changes,
      });
      if (result.count !== ids.length) throw new FinanceAgendaError(conflict);
    }
    if (create.length) await tx.agendaLesson.createMany({ data: create.map(date => ({
      studentId: agenda.id, date, weekday: date.getUTCDay(), time, year, month,
    })) });
    const summary = applyMonth
      ? `${month}/${year}: ${create.length} criada(s), ${update.length} ajustada(s) e ${retire.length} retirada(s).`
      : "Nenhuma aula alterada.";
    const days = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
    const describe = (list: number[]) => list.map(day => days[day]).join(", ") || "sem dias";
    await tx.agendaLog.create({ data: {
      studentId: agenda.id, createdByUserId: actorId,
      action: student ? "UPDATE_FINANCE_SCHEDULE" : "CREATE_LINKED_STUDENT",
      description: `Rotina pelo Financeiro: ${describe(fields.weekdays)} ${fields.time ?? "sem horário"} → ${describe(weekdays)} ${time}. ${summary}`,
    } });
    return { message: `Horário salvo. ${summary}` };
  });
}
