import { getPrisma } from "@/lib/prisma";
import { getWhatsappConfig } from "./config";
import { decrypt } from "./crypto";
import { morningContext, morningDue, MORNING_ID, nextMorningAt } from "./morning-domain";
import { isActiveWhatsappAdmin } from "./permissions";

const issues = new Map(Object.entries({
  CHECK_CONNECTION: "Não foi possível verificar a conexão.",
  MORNING_DISCONNECTED: "WhatsApp desconectado. Confira o pareamento.",
  CHECK_GROUP: "O grupo não pôde ser consultado.",
  MORNING_GROUP_BLOCKED: "O grupo autorizado não foi encontrado com o nome Interno.",
  READ_HISTORY: "Histórico de mensagens indisponível.",
  GENERATE: "Falha ao preparar o texto. Confira a conexão com a IA.",
  MORNING_GENERATION_FAILED: "Os textos gerados não passaram pela validação de conteúdo e variedade.",
  MORNING_PROVIDER_LIMIT: "A API atingiu um limite. Confira as cotas e o saldo.",
  MORNING_GENERATION_UNAVAILABLE: "Provedor de IA indisponível. Confira a configuração do modelo.",
  CATTY_BUDGET_REACHED: "Saldo do limite mensal insuficiente para a próxima chamada.",
  CATTY_PRICE_UNAVAILABLE: "Tarifa do modelo não configurada.",
  CHECK_PERMISSION: "Não foi possível validar a autorização final.",
  SEND: "O WhatsApp recusou a mensagem.",
  PREPARATION_OR_SEND_FAILED: "Registro antigo sem detalhe da etapa.",
  ADMIN_BLOCKED: "Administrador sem autorização ativa.",
  PAUSED_OR_EXPIRED: "Rotina pausada ou janela de envio encerrada.",
}));

export async function getMorningOverview(actor: { role: string; isActive: boolean; deletedAt: Date | null }) {
  if (!isActiveWhatsappAdmin(actor)) throw new Error("ADMIN_REQUIRED");
  const store = getPrisma();
  const now = new Date();
  const config = getWhatsappConfig();
  const [routine, runs, lastSuccess] = await Promise.all([
    store.cattyMorningRoutine.findUnique({ where: { id: MORNING_ID } }),
    store.cattyMorningRun.findMany({ where: { routineId: MORNING_ID }, orderBy: { createdAt: "desc" }, take: 7 }),
    store.cattyMorningRun.findFirst({ where: { routineId: MORNING_ID, status: "SENT" }, orderBy: { createdAt: "desc" }, select: { dateKey: true } }),
  ]);
  const due = routine && morningDue(routine, now) && !runs.some(run => run.dateKey === morningContext(now).date);
  return {
    ...(lastSuccess ? { lastSuccess: lastSuccess.dateKey } : {}),
    configured: Boolean(config), enabled: routine?.enabled ?? false, version: routine?.updatedAt.toISOString() ?? null,
    nextAt: routine?.enabled ? (due ? now : nextMorningAt(now)).toISOString() : null,
    runs: runs.map(run => {
      let text: string | null = null;
      if (run.replyCiphertext && config) {
        try { text = decrypt(run.replyCiphertext, `morning-reply:${run.id}`, config.encryptionKey); } catch { /* No ciphertext or secrets in UI errors. */ }
      }
      const issue = issues.get(run.errorCode ?? "");
      return { id: run.id, date: run.dateKey, status: run.status, text, ...(issue ? { issue } : {}) };
    }),
  };
}
export type MorningOverview = Awaited<ReturnType<typeof getMorningOverview>>;
