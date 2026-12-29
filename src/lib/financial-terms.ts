import type { FinancialForecast, Prisma } from "@/generated/prisma/client";

type Terms = Pick<FinancialForecast, "amountCents" | "paymentDay" | "paymentMethod">;
type DatedTerms = Terms & Pick<FinancialForecast, "year" | "month">;

// A chave (aluno, ano, mês) marca o início da vigência, não uma cobrança.
export function currentTermsQuery(year: number, month: number) {
  return {
    where: { OR: [{ year: { lt: year } }, { year, month: { lte: month } }] },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    take: 1,
  } satisfies Prisma.FinancialForecastFindManyArgs;
}

export function tuitionTerms({ amountCents, paymentDay, paymentMethod }: Terms): Terms {
  return { amountCents, paymentDay, paymentMethod };
}

// Projeta o ano em memória sem gravar nem consultar cada mês separadamente.
export function termsByMonth(year: number, changes: DatedTerms[]) {
  const result: Record<number, Terms> = {};
  const ordered = [...changes].sort((a, b) => a.year - b.year || a.month - b.month);
  let cursor = 0;
  let active: Terms | undefined;
  for (let month = 1; month <= 12; month++) {
    while (cursor < ordered.length) {
      const change = ordered[cursor];
      if (change.year > year || (change.year === year && change.month > month)) break;
      active = tuitionTerms(change);
      cursor++;
    }
    if (active) result[month] = active;
  }
  return result;
}

export function saveTuitionTerms(
  tx: Prisma.TransactionClient,
  key: Pick<FinancialForecast, "studentId" | "year" | "month">,
  input: Terms,
) {
  const terms = tuitionTerms(input);
  return tx.financialForecast.upsert({
    where: { studentId_year_month: key }, create: { ...key, ...terms }, update: terms,
  });
}
