import { createHash } from "node:crypto";
import type { CattyResponsePlan } from "./catty";
import type { Role } from "./roles";
import { getPrisma } from "./prisma";

export const CATTY_CHAT_LIMITS = {
  requestsPerMinute: 20,
  gptPerMinute: 6,
  gptPerDay: 40,
  schoolGptPerDay: 300,
  bodyBytes: 32_768,
  promptBytes: 32_768,
} as const;

const localCalendar = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo",
});

function schoolDate(now: Date) {
  const [day, month, year] = localCalendar.format(now).split("/").map(Number);
  return year * 10000 + month * 100 + day;
}

// Birth dates are calendar dates stored as UTC midnight. Never add them to prompts.
export function canUseCattyGpt(role: Role, birthDate?: Date | null, now = new Date()) {
  if (role !== "STUDENT") return role === "ADMIN" || role === "TEACHER";
  if (!birthDate || !Number.isFinite(birthDate.getTime())) return false;
  const birthday = birthDate.getUTCFullYear() * 10000 +
    (birthDate.getUTCMonth() + 1) * 100 + birthDate.getUTCDate();
  return birthday + 130000 <= schoolDate(now);
}

export const CATTY_PRIVATE_NOTICE =
  "Vamos proteger seus dados. Envie só a dúvida de inglês, sem telefone, e-mail, documento, senha ou chave de acesso.";

export function containsPrivateCattyData(value: string) {
  const text = value.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");
  return (text.includes("@") && /[^\s@]{1,100}@[^\s@]{1,200}\.[^\s@]+/u.test(text)) ||
    /(?:\d[\s().+/-]*){9}/u.test(text) ||
    /\b(?:sk-(?:proj-)?[\w-]{12,}|AIza[\w-]{25,}|Bearer\s+[\w.-]{10,}|eyJ[\w-]{8,}\.[\w-]+\.[\w-]+)\b/i.test(text) ||
    /\b(?:senha|password|passcode|pin|token|api[_ -]?key|chave (?:da )?api|cpf|cnpj)\s*(?:[:=]|é\s+|is\s+)\s*\S+/iu.test(text);
}

export function needsLocalCattyReply(plan: CattyResponsePlan) {
  return plan.localStudy || ["ready_answer_request", "code_api_request", "out_of_scope"].includes(plan.intent);
}

type Counter = { key: string; period: number; limit: number };

export function cattyQuotaCounters(userId: string, now: Date, kind: "message" | "gpt"): Counter[] {
  const key = createHash("sha256").update("catty-quota:" + userId).digest("hex");
  const minute = Math.floor(now.getTime() / 60_000);
  if (kind === "message") {
    return [{ key: "chat:" + key, period: minute, limit: CATTY_CHAT_LIMITS.requestsPerMinute }];
  }
  const day = schoolDate(now);
  return [
    { key: "gpt-minute:" + key, period: minute, limit: CATTY_CHAT_LIMITS.gptPerMinute },
    { key: "gpt-day:" + key, period: day, limit: CATTY_CHAT_LIMITS.gptPerDay },
    { key: "gpt-school", period: day, limit: CATTY_CHAT_LIMITS.schoolGptPerDay },
  ];
}

class QuotaReached extends Error {}

// Acquire in the same order in every replica. Never hold a transaction during fetch.
export async function reserveCattyQuota(userId: string, kind: "message" | "gpt", now = new Date(), db = getPrisma()) {
  const counters = cattyQuotaCounters(userId, now, kind);
  try {
    await db.$transaction(async (tx) => {
      for (const { key, period, limit } of counters) {
        const affected = await tx.$executeRaw`
          INSERT INTO "CattyQuota" AS q ("key", "period", "used")
           VALUES (${key}, ${period}::integer, 1)
           ON CONFLICT ("key") DO UPDATE
           SET "period" = EXCLUDED."period",
               "used" = CASE WHEN q."period" < EXCLUDED."period" THEN 1 ELSE q."used" + 1 END
           WHERE q."period" < EXCLUDED."period"
              OR (q."period" = EXCLUDED."period" AND q."used" < ${limit}::integer)`;
        if (affected !== 1) throw new QuotaReached();
      }
    });
    return true;
  } catch (error) {
    if (error instanceof QuotaReached) return false;
    throw error;
  }
}
