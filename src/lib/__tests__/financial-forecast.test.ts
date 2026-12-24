import assert from "node:assert/strict";
import test from "node:test";
import { getTuitionForecast } from "../financial-forecast";
import { monthsWithoutPayment } from "../admin-year-roster";

const known = { reference: { amountCents: 28550 } };
const unknown = { reference: null };

test("a previsão do mês soma as referências dos polos sem criar recebíveis", () => {
  const first = [known, unknown];
  const second = [{ reference: { amountCents: 9010 } }];
  const month = getTuitionForecast(0, [...first, ...second]);
  assert.deepEqual(month, { totalCents: 37560, estimatedCents: 37560, unpricedCount: 1 });
  assert.equal(getTuitionForecast(0, first).totalCents, 28550);
  assert.equal(getTuitionForecast(0, second).totalCents, 9010);
  assert.equal(getTuitionForecast(0, [unknown]).totalCents, null);
  assert.equal(getTuitionForecast(0, []).totalCents, 0);
});

test("um lançamento substitui a estimativa e uma retirada não a reativa", () => {
  const months = monthsWithoutPayment([
    { month: 2, isActive: true },
    { month: 3, isActive: false },
  ]);
  const forecast = (month: number, posted: number) =>
    getTuitionForecast(posted, months.includes(month) ? [known] : []);
  assert.equal(forecast(1, 10000).totalCents, 38550);
  assert.equal(forecast(2, 30000).totalCents, 30000);
  assert.equal(forecast(3, 0).totalCents, 0);
  assert.equal(forecast(4, 0).totalCents, 0);
});
