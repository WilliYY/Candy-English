import { hasCompleteFinancialRegistration } from "@/lib/financial-completeness";
import { termsByMonth } from "@/lib/financial-terms";
import type { getPrisma } from "@/lib/prisma";
import { FIRST_SCHOOL_YEAR } from "@/lib/school-year";
import type { SecretariaSpecificUnit } from "@/lib/secretaria-unit-filter";

type Store = ReturnType<typeof getPrisma>;
type Unit = SecretariaSpecificUnit | "ALL";
type Period = { month: number; isActive: boolean };

// A retirada interrompe a referência até uma eventual reativação explícita.
export function monthsWithoutPayment(periods: Period[]) {
  const activeByMonth = new Map(periods.map((p) => [p.month, p.isActive]));
  const missing: number[] = [];
  let active = true;
  for (let month = 1; month <= 12; month++) {
    const existing = activeByMonth.get(month);
    if (existing !== undefined) active = existing;
    else if (active) missing.push(month);
  }
  return missing;
}

// Consultas exclusivas do admin. Cadastros antigos podem não ter conta no AVA.
const activeOrUnlinked = [
  { studentProfileId: null },
  { studentProfile: { user: { isActive: true, role: "STUDENT" as const } } },
];

export async function previousFinanceRoster(
  db: Pick<Store, "financialStudent">,
  year: number,
  unit: Unit = "ALL",
) {
  if (year <= FIRST_SCHOOL_YEAR) return [];
  const students = await db.financialStudent.findMany({
    where: {
      ...(unit === "ALL" ? {} : { unit }),
      OR: activeOrUnlinked,
      payments: { some: { year: year - 1, month: 12, isActive: true } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: {
      id: true, name: true, unit: true,
      forecasts: {
        where: { year: { lte: year } },
        select: { year: true, month: true, amountCents: true, paymentDay: true, paymentMethod: true },
      },
      payments: {
        where: { OR: [{ year }, { year: year - 1, month: 12, isActive: true }] },
        select: {
          year: true, month: true, isActive: true,
          snapshotAmountCents: true, snapshotPaymentDay: true, snapshotPaymentMethod: true,
        },
      },
    },
  });
  return students.map(({ id, name, unit, payments, forecasts = [] }) => {
    const december = payments.find((p) => p.year === year - 1 && p.month === 12 && p.isActive);
    const reference = december && {
      amountCents: december.snapshotAmountCents,
      paymentDay: december.snapshotPaymentDay,
      paymentMethod: december.snapshotPaymentMethod,
    };
    return {
      id, name, unit,
      months: monthsWithoutPayment(payments.filter((p) => p.year === year)),
      forecasts: termsByMonth(year, forecasts),
      reference: reference && hasCompleteFinancialRegistration(reference) ? reference : null,
    };
  });
}

export async function previousAgendaRoster(
  db: Pick<Store, "agendaStudent">,
  year: number,
  month: number | null,
  unit: Unit,
) {
  if (year <= FIRST_SCHOOL_YEAR) return [];
  return db.agendaStudent.findMany({
    where: {
      isActive: true,
      ...(unit === "ALL" ? {} : { unit }),
      OR: activeOrUnlinked,
      lessons: {
        some: { year: year - 1, isActive: true, isMakeup: false },
        ...(month !== null && { none: { year, month, isActive: true } }),
      },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, unit: true },
  });
}
