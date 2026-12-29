import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import { getFinanceAgenda, saveFinanceAgenda } from "@/lib/finance-agenda-editor";
import { hasCompleteFinancialRegistration } from "@/lib/financial-completeness";
import { currentTermsQuery, saveTuitionTerms } from "@/lib/financial-terms";
import { createLockedFinancialPayment, FinancialPeriodError } from "@/lib/financial-period-operations";
import { financeEditorKey, financeEditorWrite, type FinanceEditorKey } from "@/lib/validations/finance-editor";

type Store = Pick<ReturnType<typeof getPrisma>, "$transaction">;
const changed = "A ficha mudou. Feche e abra novamente para conferir os dados.";

async function readMonth(tx: Prisma.TransactionClient, actorId: string, key: FinanceEditorKey, lock: boolean) {
  const { studentId, year, month } = key;
  const actor = await tx.user.findFirst({ where: { id: actorId, role: "ADMIN", isActive: true }, select: { id: true } });
  if (!actor) throw new FinancialPeriodError("Acesso administrativo indisponível.");
  if (lock) {
    await tx.$queryRaw`SELECT "id" FROM "FinancialStudent" WHERE "id" = ${studentId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "FinancialPayment" WHERE "studentId" = ${studentId}
      AND (("year" = ${year} AND "month" <= ${month}) OR ("year" = ${year - 1} AND "month" = 12))
      ORDER BY "year", "month" FOR UPDATE`;
  }
  const student = await tx.financialStudent.findUnique({
    where: { id: studentId },
    include: {
      studentProfile: { select: { user: { select: { isActive: true, role: true } } } },
      forecasts: currentTermsQuery(year, month),
      payments: {
        where: { OR: [{ year, month: { lte: month } }, { year: year - 1, month: 12 }] },
        select: {
          id: true, year: true, month: true, isActive: true, updatedAt: true,
          snapshotAmountCents: true, snapshotPaymentDay: true, snapshotPaymentMethod: true,
        },
        orderBy: [{ year: "desc" }, { month: "desc" }],
      },
    },
  });
  if (!student || (student.studentProfileId && (!student.studentProfile?.user.isActive || student.studentProfile.user.role !== "STUDENT"))) {
    throw new FinancialPeriodError("Cadastro indisponível ou conta inativa.");
  }
  const latest = student.payments[0];
  const payment = latest?.year === year && latest.month === month ? latest : null;
  const december = student.payments.find((p) => p.year === year - 1 && p.month === 12);
  if (!latest?.isActive || (!payment && (!december?.isActive || year <= 2026))) {
    throw new FinancialPeriodError("A mensalidade foi retirada ou não há uma referência ativa para este mês.");
  }
  const forecast = student.forecasts[0];
  const source = payment ?? december;
  const terms = !payment && forecast ? forecast : {
    amountCents: source?.snapshotAmountCents,
    paymentDay: source?.snapshotPaymentDay,
    paymentMethod: source?.snapshotPaymentMethod,
  };
  const complete = hasCompleteFinancialRegistration(terms);
  const version = createHash("sha256").update(JSON.stringify([
    student.id, year, month, student.updatedAt, latest.id, latest.updatedAt, december?.updatedAt,
    forecast?.year, forecast?.month, forecast?.updatedAt, forecast?.amountCents, forecast?.paymentDay, forecast?.paymentMethod,
  ])).digest("hex");
  const editor = {
    version, kind: payment ? "PAYMENT" as const : "FORECAST" as const,
    amountCents: terms.amountCents || null,
    paymentDay: complete ? terms.paymentDay! : null,
    paymentMethod: complete ? terms.paymentMethod! : null,
  };
  return { actor, student, payment, editor };
}

export async function getFinanceEditor(actorId: string, input: unknown, options: { store?: Store } = {}) {
  const parsed = financeEditorKey.safeParse(input);
  if (!parsed.success) throw new FinancialPeriodError("Confira aluno, ano e mês.");
  const { editor } = await (options.store ?? getPrisma()).$transaction((tx) => readMonth(tx, actorId, parsed.data, false));
  const agenda = await getFinanceAgenda(actorId, parsed.data, options);
  return { ...editor, agenda };
}

export type FinanceEditor = Awaited<ReturnType<typeof getFinanceEditor>>;

export async function saveFinanceEditor(actorId: string, input: unknown, options: { store?: Store } = {}) {
  if (input && typeof input === "object" && "action" in input && input.action === "AGENDA") {
    const agenda = Object.fromEntries(Object.entries(input).filter(([key]) => key !== "action"));
    return saveFinanceAgenda(actorId, agenda, options);
  }
  const parsed = financeEditorWrite.safeParse(input);
  if (!parsed.success) throw new FinancialPeriodError("Confira o valor, o vencimento e a forma de pagamento.");
  const { studentId, year, month, version, action, ...terms } = parsed.data;
  const key = { studentId, year, month };
  return (options.store ?? getPrisma()).$transaction(async (tx) => {
    const { actor, student, payment, editor } = await readMonth(tx, actorId, key, true);
    if (editor.version !== version || Boolean(payment) !== (action === "UPDATE")) {
      throw new FinancialPeriodError(changed);
    }
    if (action === "CREATE") {
      await createLockedFinancialPayment(tx, actor, { ...student, ...terms }, year, month);
      // Lançar sem mudar uma previsão herdada não interrompe a vigência anterior.
      if (!student.forecasts[0] || editor.amountCents !== terms.amountCents ||
          editor.paymentDay !== terms.paymentDay || editor.paymentMethod !== terms.paymentMethod) {
        await saveTuitionTerms(tx, key, terms);
      }
      return { message: "Mensalidade pendente. Os próximos meses sem lançamento usarão estes dados." };
    }
    if (payment) {
      const write = await tx.financialPayment.updateMany({
        where: { id: payment.id, isActive: true, updatedAt: payment.updatedAt },
        data: {
          snapshotAmountCents: terms.amountCents, snapshotPaymentDay: terms.paymentDay,
          snapshotPaymentMethod: terms.paymentMethod,
        },
      });
      if (write.count !== 1) throw new FinancialPeriodError(changed);
    }
    await saveTuitionTerms(tx, key, terms);
    const label = payment ? "Mensalidade" : "Previsão";
    await tx.financialLog.create({ data: {
      action: payment ? "MONTH_TERMS_UPDATED" : "FORECAST_UPDATED",
      createdByUserId: actor.id, studentId, paymentId: payment?.id ?? null,
      description: `${label} e padrão a partir de ${month}/${year} de ${student.name}. Valor em centavos ${editor.amountCents ?? "—"} → ${terms.amountCents}, dia ${editor.paymentDay ?? "—"} → ${terms.paymentDay}, forma ${editor.paymentMethod ?? "—"} → ${terms.paymentMethod}.`,
    } });
    return { message: payment ? "Mensalidade e padrão dos próximos meses atualizados." : "Previsão salva para este mês e os próximos, sem gerar cobrança." };
  });
}
