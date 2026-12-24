import assert from "node:assert/strict";
import test from "node:test";
import { monthsWithoutPayment } from "../admin-year-roster";
import { getMobileAdminAgenda } from "../mobile-admin-agenda";
import { getMobileAdminFinance } from "../mobile-admin-finance";

const admin = { id: "admin", email: "admin@example.com", name: "Admin", role: "ADMIN" as const };
const student = { id: "financial-1", name: "Ana", unit: "IVATE" as const };
const period = { year: 2027, month: 1, unit: "IVATE" };
const empty = { findMany: async () => [] };
const financeStore = { financialPayment: empty } as never;
const agendaStore = { agendaLesson: empty } as never;

test("a withdrawn period ends visibility until a later active payment, without duplicates", () => {
  assert.deepEqual(monthsWithoutPayment([]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(monthsWithoutPayment([
    { month: 11, isActive: true },
    { month: 4, isActive: false },
    { month: 2, isActive: true },
  ]), [1, 3, 12]);
  assert.deepEqual(monthsWithoutPayment([{ month: 1, isActive: false }]), []);
});

test("January shows December registrations separately, never as invoices or revenue", async () => {
  const rosterStore = {
    financialStudent: {
      async findMany({ where, select }: { where: Record<string, unknown>; select: Record<string, unknown> }) {
        assert.deepEqual(where.payments, { some: { year: 2026, month: 12, isActive: true } });
        assert.equal(where.unit, "IVATE");
        assert.deepEqual(where.OR, [
          { studentProfileId: null },
          { studentProfile: { user: { isActive: true, role: "STUDENT" } } },
        ]);
        const december = {
          year: 2026, month: 12, isActive: true,
          snapshotAmountCents: 28500, snapshotPaymentDay: 5, snapshotPaymentMethod: "PIX",
          isPaid: true, sales: [{ totalCents: 3200 }], snapshotCpf: "private",
        };
        assert.deepEqual((select.payments as { where: unknown }).where, {
          OR: [{ year: 2027 }, { year: 2026, month: 12, isActive: true }],
        });
        return [
          { ...student, payments: [december] },
          { ...student, id: "already-open", payments: [december, { year: 2027, month: 1, isActive: true }] },
          { ...student, id: "retired", payments: [december, { year: 2027, month: 1, isActive: false }] },
          { ...student, name: "Bruno", id: "other", payments: [{ ...december, snapshotPaymentMethod: "A_DEFINIR" }] },
        ];
      },
    },
  } as never;
  const input = { ...period, query: "ANA" };
  const options = { store: financeStore, rosterStore, now: () => new Date("2027-01-01T12:00:00Z") };
  const { previousYearStudents, ...finance } = await getMobileAdminFinance(admin, input, options);
  assert.deepEqual(previousYearStudents, [student]);
  const detailed = await getMobileAdminFinance(admin, input, { ...options, includePreviousYearDetails: true });
  assert.deepEqual(detailed.previousYearStudents, [{
    ...student, reference: { amountCents: 28500, paymentDay: 5, paymentMethod: "PIX" },
  }]);
  assert.deepEqual(detailed.scopeSummary, finance.scopeSummary);
  assert.deepEqual(detailed.items, []);
  const incomplete = await getMobileAdminFinance(admin, { ...period, query: "Bruno" }, {
    ...options, includePreviousYearDetails: true,
  });
  assert.deepEqual(incomplete.previousYearStudents, [
    { ...student, name: "Bruno", id: "other", reference: null },
  ]);
  const december = await getMobileAdminFinance(admin, { ...input, month: 12 }, options);
  assert.equal(december.previousYearStudents?.some((row) => row.id === student.id), true);
  const legacy = await getMobileAdminFinance(admin, input, { ...options, rosterStore: undefined });
  assert.deepEqual(finance, legacy);
  assert.equal(finance.total, 0);
  assert.deepEqual(finance.items, []);
  const filtered = await getMobileAdminFinance(admin, { ...input, status: "PENDING" }, options);
  assert.equal("previousYearStudents" in filtered, false);
});

test("the agenda lists prior routines without inventing classes, absences or pending attendance", async () => {
  const options = {
    store: agendaStore,
    rosterStore: { agendaStudent: {
      async findMany({ where }: { where: Record<string, unknown> }) {
        assert.equal(where.isActive, true);
        assert.equal(where.unit, "IVATE");
        assert.deepEqual(where.lessons, {
          some: { year: 2026, isActive: true, isMakeup: false },
          none: { year: 2027, month: 1, isActive: true },
        });
        return [student, { ...student, id: "other", name: "Bruno" }];
      },
    } } as never,
    now: () => new Date("2027-01-01T12:00:00Z"),
  };
  const input = { ...period, query: "ana" };
  const { previousYearStudents, ...agenda } = await getMobileAdminAgenda(admin, input, options);
  assert.deepEqual(previousYearStudents, [student]);
  const legacy = await getMobileAdminAgenda(admin, input, { ...options, rosterStore: undefined });
  assert.deepEqual(agenda, legacy);
  assert.equal(agenda.summary.count, 0);
  assert.deepEqual(agenda.dailyLessons, []);
});

test("no carryover before the first school year, and no roster for teachers", async () => {
  const teacher = { ...admin, role: "TEACHER" as const };
  const options = { store: { financialPayment: empty, agendaLesson: empty } as never, rosterStore: {} as never };
  for (const read of [getMobileAdminAgenda, getMobileAdminFinance]) {
    const initial = await read(admin, { ...period, year: 2026 }, options);
    assert.deepEqual(initial.previousYearStudents, []);
    await assert.rejects(read(teacher, period, options), { code: "ROLE_FORBIDDEN" });
  }
});
