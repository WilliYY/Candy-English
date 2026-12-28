import { z } from "zod";

const cents = (min: number, max: number) => z.string().trim().regex(/^\d{1,6}([.,]\d{1,2})?$/)
  .transform(text => Math.round(Number(text.replace(",", ".")) * 100))
  .pipe(z.number().int().min(min).max(max));

export const cattyBudgetInput = z.object({
  limitCents: z.union([z.literal("").transform(() => null), cents(0, 10_000_000)]),
  usdCents: cents(1, 5000),
  version: z.coerce.number().int().positive().max(2_147_483_646),
});
