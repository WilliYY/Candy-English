import test from "node:test";
import assert from "node:assert/strict";
import { getFinanceEditor, saveFinanceEditor } from "../finance-editor";
import { monthlyTermsForm } from "../validations/finance-editor";
import { previousFinanceRoster } from "../admin-year-roster";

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
      findUnique: async () => ({ ...student, payments, forecasts }),
      findMany: async () => [{ ...student, payments, forecasts }],
    },
    financialForecast: {
      upsert: async ({ create }: { create: Record<string, unknown> }) => {
        forecasts[0] = { ...create, updatedAt: nextVersion() };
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

test("previsão ajustada para janeiro não lança, não muda dezembro nem altera fevereiro", async () => {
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
  assert.equal(roster[0].forecasts[2], undefined);
  assert.equal(roster[0].reference?.amountCents, 29000);
  assert.equal(state.payments.length, 1);
  assert.deepEqual(state.december, before);
  assert.equal(state.logs.length, 1);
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
