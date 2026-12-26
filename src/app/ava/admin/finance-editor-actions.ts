"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { getFinanceEditor, saveFinanceEditor } from "@/lib/finance-editor";
import { FinanceAgendaError } from "@/lib/finance-agenda-editor";
import { FinancialPeriodError } from "@/lib/financial-period-operations";
import type { FinanceEditorKey } from "@/lib/validations/finance-editor";

function failure(error: unknown) {
  return { ok: false as const, message: error instanceof FinancialPeriodError || error instanceof FinanceAgendaError
    ? error.message : "Não foi possível consultar ou salvar a ficha. Atualize a página e confira o resultado." };
}

export async function loadMonthlyEditor(key: FinanceEditorKey) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") return { ok: false as const, message: "Acesso negado." };
  try {
    return { ok: true as const, editor: await getFinanceEditor(session.user.id, key) };
  } catch (error) {
    return failure(error);
  }
}

export async function saveMonthlyEditor(input: unknown) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") return { ok: false as const, message: "Acesso negado." };
  try {
    const result = await saveFinanceEditor(session.user.id, input);
    for (const path of ["/ava/admin", "/ava/teacher", "/ava/rotina", "/ava/vendas"]) revalidatePath(path);
    return { ok: true as const, message: result.message };
  } catch (error) {
    return failure(error);
  }
}
