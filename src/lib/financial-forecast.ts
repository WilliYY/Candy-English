type TuitionReference = { reference: { amountCents: number } | null };

// A projeção é apenas visual. Os lançamentos continuam sendo a base de cobrança.
export function getTuitionForecast(
  postedCents: number,
  references: readonly TuitionReference[],
) {
  let estimatedCents = 0;
  let unpricedCount = 0;
  for (const { reference } of references) {
    if (reference) estimatedCents += reference.amountCents;
    else unpricedCount++;
  }
  return {
    estimatedCents,
    unpricedCount,
    totalCents: !postedCents && !estimatedCents && unpricedCount
      ? null
      : postedCents + estimatedCents,
  };
}
