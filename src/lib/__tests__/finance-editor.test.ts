import test from "node:test";
import assert from "node:assert/strict";
import { getFinanceEditor, saveFinanceEditor } from "../finance-editor";
import { monthlyTermsForm } from "../validations/finance-editor";
import { previousFinanceRoster } from "../admin-year-roster";
import { termsByMonth, type currentTermsQuery } from "../financial-terms";

const key = { studentId: "s1", year: 2027, month: 1 };
const terms = { amountCents: 31550, paymentDay: 9, paymentMethod: "CASH" };
function fixture() {
  const december = {
    id: "dec", year: 2026, month: 12, isActive: true, isPaid: true,
    snapshotAmountCents: 29000, snapshotPaymentDay: 4, snapshotPaymentMethod: "PIX",
    updatedAt: new Date("2026-12-02T12:00:00Z"),
  };
  const student = { id: "s1", name: "Aluno fictício", studentProfileId: null, studentProfile: null,
    updatedAt: new Date("2026-12-01T10:00:00Z"), installmentsTotal: null };
  const payments: Record<string, unknown>[] = [december];
  const logs: unknown[] = [];
  const forecasts: Record<string, unknown>[] = [];
  let rev = 0;
  const nextVersion = () => new Date(1_800_000_000_000 + ++rev);
  const db = {
    user: { findFirst: async ({ where }: { where: { id: string } }) => where.id === "adm" ? { id: "adm" } : null },
    $queryRaw: async () => [],
    financialStudent: {
      findUnique: async ({ include }: { include?: { forecasts: ReturnType<typeof currentTermsQuery> } }) => {
        if (!include) return student; // A aba Aulas consulta o vínculo, sem previsões.
        const query = include.forecasts;
        const [previous, current] = query.where.OR;
        assert.ok(typeof previous.year === "object" && typeof current.year === "number" && current.month);
        const year = current.year;
        const month = current.month.lte;
        assert.equal(previous.year.lt, year);
        assert.deepEqual(query.orderBy, [{ year: "desc" }, { month: "desc" }]);
        assert.equal(query.take, 1);
        return {
          ...student, payments,
          forecasts: forecasts.filter(f => Number(f.year) < year ||
            (f.year === year && Number(f.month) <= month))
            .sort((a, b) => Number(b.year) - Number(a.year) || Number(b.month) - Number(a.month)).slice(0, query.take),
        };
      },
      findMany: async () => [{ ...student, payments, forecasts }],
    },
    financialForecast: {
      upsert: async ({ create }: { create: Record<string, unknown> }) => {
        const existing = forecasts.findIndex(f => f.year === create.year && f.month === create.month);
        forecasts[existing < 0 ? forecasts.length : existing] = { ...create, updatedAt: nextVersion() };
      },
    },
    financialPayment: {
      findFirst: async () => december,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = { ...data, id: "jan", updatedAt: nextVersion() };
        payments.unshift(created);
        return created;
      },
      updateMany: async ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(payments[0], data, { updatedAt: nextVersion() });
        return { count: 1 };
      },
    },
    financialLog: { create: async (row: unknown) => logs.push(row) },
  };
  let queue = Promise.resolve();
  const store = { ...db, $transaction: (fn: (tx: unknown) => Promise<unknown>) => {
    const work = queue.then(() => fn(db));
    queue = work.then(() => undefined, () => undefined);
    return work;
  } };
  return { store: store as never, payments, forecasts, logs, december, student };
}

test("a previsão de janeiro vale nos meses seguintes sem lançar nem mudar dezembro", async () => {
  const state = fixture();
  const before = { ...state.december };
  const original = await getFinanceEditor("adm", key, state);
  assert.equal(original.kind, "FORECAST");
  assert.equal(original.amountCents, 29000);
  assert.equal(original.agenda, null);
  const edit = { ...key, version: original.version, action: "FORECAST", ...terms };
  await saveFinanceEditor("adm", edit, state);
  await assert.rejects(saveFinanceEditor("adm", edit, state), /mudou/);
  const roster = await previousFinanceRoster(state.store, key.year, "ALL");
  assert.equal(roster[0].forecasts[1].amountCents, terms.amountCents);
  assert.deepEqual(roster[0].forecasts[2], terms);
  assert.deepEqual(roster[0].forecasts[12], terms);
  assert.equal(state.forecasts.length, 1);
  assert.equal(roster[0].reference?.amountCents, 29000);
  assert.equal(state.payments.length, 1);
  assert.deepEqual(state.december, before);
  assert.equal(state.logs.length, 1);
});

test("uma nova vigência não altera o passado, não apaga um ajuste posterior e invalida telas antigas", async () => {
  const state = fixture();
  const read = (month: number) => getFinanceEditor("adm", { ...key, month }, state);
  const save = async (month: number, value: number) => saveFinanceEditor("adm", {
    ...key, month, version: (await read(month)).version, ...terms, amountCents: value, action: "FORECAST",
  }, state);
  const stale = await read(5);
  await save(7, 41000);
  await save(3, 33000);
  await assert.rejects(saveFinanceEditor("adm", { ...key, month: 5, version: stale.version, ...terms, action: "FORECAST" }, state), /mudou/);
  assert.equal((await read(2)).amountCents, 29000);
  assert.equal((await read(5)).amountCents, 33000);
  assert.equal((await read(5)).paymentMethod, "CASH");
  assert.equal((await read(5)).paymentDay, 9);
  assert.equal((await read(7)).amountCents, 41000);
  const [row] = await previousFinanceRoster(state.store, key.year);
  assert.equal(row.forecasts[2], undefined);
  assert.equal(row.forecasts[6].amountCents, 33000);
  assert.equal(row.forecasts[12].amountCents, 41000);
  assert.equal(state.payments.length, 1);
});

test("o padrão atravessa a virada do ano e respeita o mês da próxima alteração", () => {
  const entries = [
    { year: 2028, month: 4, ...terms, paymentDay: 31 },
    { year: 2027, month: 11, ...terms },
  ];
  const periods = termsByMonth(2028, entries);
  assert.deepEqual(periods[1], terms);
  assert.equal(periods[3].paymentDay, 9);
  assert.equal(periods[4].paymentDay, 31);
  assert.deepEqual(termsByMonth(2026, entries), {});
});

test("duas abas abrem uma só mensalidade e ajustes preservam a baixa e a observação", async () => {
  const state = fixture();
  const { version } = await getFinanceEditor("adm", key, state);
  const create = () => saveFinanceEditor("adm", { ...key, version, ...terms, action: "CREATE" }, state);
  const results = await Promise.allSettled([create(), create()]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(state.payments.length, 2);
  const jan = state.payments[0];
  assert.equal(jan.snapshotAmountCents, terms.amountCents);
  assert.equal(jan.isPaid, false);
  assert.equal(jan.snapshotPaymentMethod, "CASH");
  assert.deepEqual((await previousFinanceRoster(state.store, key.year))[0].forecasts[2], terms);
  Object.assign(jan, { isPaid: true, paidAt: "2027-01-08", note: "Preservar" });
  const current = await getFinanceEditor("adm", key, state);
  assert.equal(current.kind, "PAYMENT");
  const update = { ...key, version: current.version, action: "UPDATE", ...terms, amountCents: 39900, paymentDay: 12 };
  await saveFinanceEditor("adm", update, state);
  assert.equal(jan.snapshotAmountCents, 39900);
  assert.equal(jan.snapshotPaymentDay, 12);
  assert.equal(jan.isPaid, true);
  assert.equal(jan.paidAt, "2027-01-08");
  assert.equal(jan.note, "Preservar");
  assert.equal((await getFinanceEditor("adm", { ...key, month: 2 }, state)).amountCents, 39900);
  assert.equal((await previousFinanceRoster(state.store, key.year))[0].forecasts[2].paymentDay, 12);
  await assert.rejects(saveFinanceEditor("adm", update, state), /mudou/);
  assert.equal(state.logs.length, 2);
});

test("recusa alteração de outro estado, conta sem acesso, dados inválidos e retirada", async () => {
  const state = fixture();
  const { version } = await getFinanceEditor("adm", key, state);
  const data = { ...key, version, action: "FORECAST", ...terms };
  await assert.rejects(saveFinanceEditor("teacher", data, state));
  for (const invalid of [{ month: 2 }, { action: "UPDATE" }, { paymentDay: 32 }, { paymentMethod: "?" }, { amountCents: 0 }, { isPaid: true }]) {
    await assert.rejects(saveFinanceEditor("adm", { ...data, ...invalid }, state));
  }
  state.december.isActive = false;
  await assert.rejects(saveFinanceEditor("adm", data, state));
  assert.equal(state.forecasts.length, 0);
  assert.equal(state.logs.length, 0);
});

test("valor em reais usa centavos e recusa entradas ambíguas", () => {
  const parse = (amount: string) => monthlyTermsForm.safeParse({ ...terms, amount });
  assert.equal(parse("315,50").data?.amount, 31550);
  assert.equal(parse("1.235,76").data?.amount, 123576);
  assert.equal(parse("15.80").data?.amount, 1580);
  for (const value of ["0", "01,003", "-20", "R$ 10,000", "1e10"]) assert.equal(parse(value).success, false);
});
