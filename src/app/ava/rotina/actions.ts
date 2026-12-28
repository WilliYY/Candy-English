"use server";

import { revalidatePath } from "next/cache";
import { changeCattyBudget } from "@/lib/catty-budget-admin";
import { requireWhatsappAdmin } from "@/lib/catty-whatsapp/admin";
import { configureMorningRoutine, MorningAdminError } from "@/lib/catty-whatsapp/morning-admin";

export async function cattyBudgetAction(_previous: string, form: FormData) {
  try {
    const actor = await requireWhatsappAdmin();
    const updated = await changeCattyBudget(actor.id, {
      limitCents: form.get("limit"), usdCents: form.get("rate"), version: form.get("version"),
    });
    if (!updated) return "Confira os valores e atualize a página se o orçamento já foi alterado.";
    revalidatePath("/ava/rotina");
    return "Orçamento atualizado.";
  } catch {
    return "Não foi possível salvar. Confira seu acesso e tente novamente.";
  }
}

export async function morningRoutineAction(input: unknown) {
  try {
    const actor = await requireWhatsappAdmin();
    const result = await configureMorningRoutine(actor.id, input);
    revalidatePath("/ava/rotina");
    return { ok: true, message: result.message };
  } catch (error) {
    return { ok: false, message: error instanceof MorningAdminError ? error.message : "Não foi possível alterar a rotina. Atualize a página e confira sua permissão." };
  }
}
