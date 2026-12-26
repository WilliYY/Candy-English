import assert from "node:assert/strict";
import test from "node:test";
import { getFinanceAgenda, saveFinanceAgenda } from "@/lib/finance-agenda-editor";

const period = { studentId: "finance", year: 2027, month: 1 };
const now = new Date("2027-01-10T12:00:00Z");
const admin = "admin";
const agenda = { id: "agenda", isActive: true, updatedAt: now, defaultTime: "08:00", weekdayMask: 2 };
const change = { ...period, time: "11:45", weekdays: [1], applyMonth: true };

function lesson(day: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `lesson-${day}`, date: new Date(Date.UTC(2027, 0, day, 12)), time: "08:00",
    status: "SCHEDULED", notes: null, isMakeup: false, updatedAt: now,
    _count: { makeupLessons: 0 }, ...overrides,
  };
}

function fixture(lessons: ReturnType<typeof lesson>[] = []) {
  const profile = {
    id: "profile", unit: "IVATE", studentPhone: null,
    user: { name: "Aluna de teste", role: "STUDENT", isActive: true, phone: null },
    agendaStudent: { ...agenda } as typeof agenda | null,
  };
  const state = { admin: true, linked: true, homonym: false, conflict: false };
  const writes: { kind: string; data: unknown }[] = [];
  const locks: string[] = [];
  function record(kind: string, data: unknown) {
    writes.push({ kind, data });
    return { id: agenda.id };
  }
  const tx = {
    $queryRaw: async (sql: TemplateStringsArray) => { locks.push(sql.join("?")); return [{ id: "link" }]; },
    user: { findFirst: async ({ where }: { where: { id: string; isActive: boolean; role: string } }) => {
      assert.deepEqual(where, { id: admin, isActive: true, role: "ADMIN" });
      return state.admin ? { id: admin } : null;
    } },
    financialStudent: { findUnique: async () => ({
      studentProfileId: state.linked ? profile.id : null, studentProfile: state.linked ? profile : null,
    }) },
    agendaStudent: {
      findFirst: async () => state.homonym ? { id: "legacy" } : null,
      update: async (args: unknown) => record("default", args),
      create: async (args: unknown) => record("link", args),
    },
    agendaLesson: {
      findMany: async ({ where }: { where: { month: number } }) => {
        assert.deepEqual(where, { studentId: agenda.id, year: 2027, month: where.month, isActive: true });
        return where.month === period.month ? lessons : [];
      },
      updateMany: async (args: { where: { id: { in: string[] } }; data: unknown }) => {
        record("edit", { ids: args.where.id.in, data: args.data });
        return { count: state.conflict ? 0 : args.where.id.in.length };
      },
      createMany: async ({ data }: { data: unknown }) => record("create", data),
    },
    agendaLog: { create: async ({ data }: { data: unknown }) => record("log", data) },
  };
  const options = { now, store: { $transaction: async (run: (tx: unknown) => Promise<unknown>) => run(tx) } as never };
  const read = () => getFinanceAgenda(admin, period, options);
  const save = (version: string, overrides: Record<string, unknown> = {}) =>
    saveFinanceAgenda(admin, { ...change, version, ...overrides }, options);
  return { profile, state, writes, locks, read, save, options };
}

test("exige ADMIN ativo na leitura e na gravação, vínculo real e formato estrito", async () => {
  const { state, profile, read, save, writes } = fixture();
  const { version } = (await read())!;
  for (const invalid of [{ weekdays: [2, 2] }, { weekdays: [7] }, { weekdays: [] }, { time: "24:01" }, { actorId: "outro" }]) {
    await assert.rejects(save(version, invalid), /Revise/);
  }
  state.admin = false;
  await assert.rejects(read(), /administrativo/);
  await assert.rejects(save(version), /administrativo/);
  state.admin = true;
  state.linked = false;
  assert.equal(await read(), null);
  await assert.rejects(save(version), /vínculo/);
  state.linked = true;
  profile.user.isActive = false;
  assert.equal(await read(), null);
  profile.user.isActive = true;
  profile.agendaStudent!.isActive = false;
  assert.equal(await read(), null);
  await assert.rejects(save(version), /vínculo/);
  profile.agendaStudent = null;
  state.homonym = true;
  assert.equal(await read(), null);
  await assert.rejects(save(version), /vínculo/);
  assert.equal(writes.length, 0);
});

test("cria o vínculo apenas ao salvar e pode ajustar o padrão sem gerar aulas", async () => {
  const { profile, read, save, writes, locks } = fixture();
  profile.agendaStudent = null;
  const snapshot = (await read())!;
  assert.deepEqual(snapshot, { version: snapshot.version, time: null, weekdays: [], scheduledCount: 0, canEdit: true });
  assert.equal(writes.length, 0);
  await save(snapshot.version, { applyMonth: false, weekdays: [0, 2] });
  assert.ok(locks.some(sql => sql.includes("pg_advisory_xact_lock")));
  assert.deepEqual(writes.map(w => w.kind), ["link", "log"]);
  assert.deepEqual(writes[0].data, { data: {
    studentProfileId: profile.id, unit: "IVATE", name: profile.user.name, phone: null, weekdayMask: 5, defaultTime: "11:45",
  }, select: { id: true } });
  assert.equal((writes[1].data as { createdByUserId: string }).createdByUserId, admin);
});

test("ajusta apenas previstas deste mês, preserva passado, frequência e reposição e cria os dias novos", async () => {
  const { read, save, writes, locks } = fixture([
    lesson(4), lesson(11, { notes: "preservar" }), lesson(12), lesson(18, { status: "ATTENDED" }),
    lesson(19, { isMakeup: true, status: "MAKEUP_SCHEDULED" }), lesson(25, { status: "MISSED" }),
  ]);
  const current = (await read())!;
  assert.equal(current.scheduledCount, 2);
  assert.deepEqual(current.weekdays, [1]);
  await save(current.version, { weekdays: [0, 1] });
  assert.ok(locks.some(sql => sql.includes("AgendaLesson") && sql.includes("FOR UPDATE")));
  assert.deepEqual(writes.map(w => w.kind), ["default", "edit", "edit", "create", "log"]);
  assert.deepEqual(writes[1].data, { ids: ["lesson-11"], data: { time: "11:45" } });
  assert.deepEqual(writes[2].data, { ids: ["lesson-12"], data: { isActive: false } });
  assert.deepEqual(writes[3].data, [10, 17, 24, 31].map(day => ({
    date: new Date(Date.UTC(2027, 0, day, 12)), weekday: 0, studentId: "agenda", year: 2027, month: 1, time: "11:45",
  })));
});

test("não mexe em aulas ao salvar padrão e rejeita conflito de reposição, observação e duplicação", async () => {
  for (const lessons of [
    [lesson(11, { isMakeup: true, status: "MAKEUP_SCHEDULED", time: "11:45" })],
    [lesson(12, { notes: "aula especial" })],
    [lesson(11), lesson(11, { id: "extra", time: "15:00" })],
  ]) {
    const { read, save, writes } = fixture(lessons);
    const { version } = (await read())!;
    await assert.rejects(save(version), /Agenda/);
    assert.equal(writes.length, 0);
    await save(version, { applyMonth: false });
    assert.deepEqual(writes.map(w => w.kind), ["default", "log"]);
  }
});

test("tela antiga, mês passado e concorrência não confirmam sucesso", async () => {
  const row = lesson(11);
  const { read, save, writes, state, options } = fixture([row]);
  const { version } = (await read())!;
  row.updatedAt = new Date(now.getTime() + 1);
  await assert.rejects(save(version), /mudou/);
  await assert.rejects(save(version, { month: 2 }), /mudou/);
  options.now = new Date("2027-02-01T02:59:00Z");
  assert.equal((await read())!.canEdit, true);
  options.now = new Date("2027-02-01T03:00:00Z");
  assert.equal((await read())!.canEdit, false);
  await assert.rejects(save(version), /mês atual/);
  assert.equal(writes.length, 0);
  options.now = now;
  state.conflict = true;
  await assert.rejects(save((await read())!.version), /mudou/);
  assert.ok(!writes.find(w => w.kind === "log"));
});
