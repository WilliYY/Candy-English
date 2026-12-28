import { getPrisma } from "./prisma";
import { schoolDate } from "./catty-guard";
import { cattyUsageSummary } from "./catty-usage";
import { readBoundedJson } from "./catty-whatsapp/domain";

export type CattyChannel = "ava" | "whatsapp" | "morning" | "evaluation";

import { estimateMicros, estimateReservation, type PriceRequest } from "./catty-pricing";
export { estimateMicros, estimateReservation } from "./catty-pricing";
export function withinBudget(limitCents: number | null, used: bigint, next: bigint) {
  return limitCents === null || used + next <= BigInt(limitCents) * BigInt(10000);
}

export function monthRange(day: number) {
  const start = day - day % 100;
  return { gte: start + 1, lte: start + 31 };
}

export async function reserveCattySpend(channel: CattyChannel, data: PriceRequest, db = getPrisma(), now = new Date()) {
  return db.$transaction(async tx => {
    // All callers use the same singleton. Never hold the lock while calling OpenAI.
    await tx.$queryRaw`SELECT "id" FROM "CattyBudget" WHERE "id" = 'school' FOR UPDATE`;
    const budget = await tx.cattyBudget.findUniqueOrThrow({ where: { id: "school" } });
    const day = schoolDate(now);
    const micros = estimateReservation(data, budget.usdCents);
    if (budget.limitCents !== null) {
      const used = await tx.cattySpend.aggregate({ where: { day: monthRange(day) }, _sum: { micros: true } });
      if (!withinBudget(budget.limitCents, used._sum.micros ?? BigInt(0), micros)) throw new Error("CATTY_BUDGET_REACHED");
    }
    return tx.cattySpend.create({ data: {
      channel, day, model: data.model, micros, usdCents: budget.usdCents, state: "reserved",
    } });
  });
}

// Transport injection in the existing unit tests never reaches this production adapter.
export function budgetedCattyFetch(channel: CattyChannel, request: typeof fetch = fetch): typeof fetch {
  return async (url, init) => {
    if (url !== "https://api.openai.com/v1/responses" || typeof init?.body !== "string") throw new Error("CATTY_BAD_REQUEST");
    const data: PriceRequest = JSON.parse(init.body);
    const db = getPrisma();
    const row = await reserveCattySpend(channel, data, db);
    // Unknown outcomes (timeouts, malformed payloads, missing usage) retain the reservation.
    const response = await request(url, init);
    if (!response.ok) {
      if ([400, 401, 403, 404, 429].includes(response.status)) {
        await db.cattySpend.update({ where: { id: row.id }, data: { state: "rejected", micros: BigInt(0) } });
      }
      return response;
    }
    const body = await readBoundedJson(response, 64_000);
    const { input, output } = cattyUsageSummary("openai", row.model, body, channel);
    if (input !== null && output !== null && input > 0) {
      const micros = estimateMicros(row.model, input, output, row.usdCents);
      await db.cattySpend.update({ where: { id: row.id }, data: { state: "measured", input, output, micros } });
    }
    return Response.json(body);
  };
}
