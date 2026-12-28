import { NextResponse } from "next/server";
import {
  buildCattyInput,
  buildCattyResponsePlan,
  type CattyMessage,
  type CattyPageContext,
  type CattyResponsePlan,
  type CattySessionContext,
  hasDisallowedCattyText,
  sanitizeCattyReply,
} from "@/lib/catty";
import {
  CATTY_AUTH_REQUIRED_REPLY,
  CATTY_BRAIN_RULES,
  hasTooManyCattyCatchphrases,
} from "@/lib/catty-personality";
import {
  CATTY_AI_CONTEXT_LIMIT,
  getCattyConversationMessages,
  persistCattyExchange,
  type CattyStoredReplySource,
} from "@/lib/catty-history";
import {
  getApprovedCattyLearningContext,
  maybeCreateCattyLearningAutoSuggestion,
  pickCattyLearningFallbackReply,
} from "@/lib/catty-learning";
import { pickCattyScenarioFallbackReply } from "@/lib/catty-scenarios";
import { CATTY_STUDY_HISTORY_LIMIT } from "@/lib/catty-study";
import { recordCattyUsage } from "@/lib/catty-usage";
import { budgetedCattyFetch } from "./catty-budget";
import { getCattyPracticeTurn } from "./catty-practice";
import { getTutorReply } from "./catty-tutor";
import { readBoundedJson } from "@/lib/catty-whatsapp/domain";
import {
  CATTY_CHAT_LIMITS,
  CATTY_PRIVATE_NOTICE,
  canUseCattyGpt,
  containsPrivateCattyData,
  unsafeCattyContent,
  cattySafetyReply,
  needsLocalCattyReply,
  reserveCattyQuota,
} from "@/lib/catty-guard";
import {
  applyCattyUserMemoryToFallbackReply,
  getCattyUserMemoryContext,
  maybeCreateCattyUserMemoryFromMessage,
} from "@/lib/catty-user-memory";
import {
  applyCattyArtifactToReply,
  pickCattyArtifactForContext,
} from "@/lib/catty-artifacts";
import {
  getCattyUserArtifactContext,
  recordCattyUserArtifactUsage,
} from "@/lib/catty-user-artifacts";
import { getPrisma } from "@/lib/prisma";
import {
  cattyChatSchema,
  cattyHistoryQuerySchema,
} from "@/lib/validations/catty";
import type { Role } from "@/lib/roles";

export type AuthenticatedCattyUser = {
  email?: string | null;
  id: string;
  name?: string | null;
  role: Role;
};

const CATTY_SYSTEM_PROMPT = [
  CATTY_BRAIN_RULES,
  "Responda de forma bilingue quando o aluno estiver praticando ingles: use ingles simples e inclua o significado em portugues quando houver pergunta em ingles, exceto no modo `advanced_word_meaning`, que prioriza explicacao em ingles.",
  "Quando a ultima mensagem do aluno estiver em ingles ou o prompt indicar English como idioma esperado, nao responda so em ingles para aluno iniciante; toda pergunta em ingles deve vir no formato `Question? = traducao curta em portugues`, salvo no comando avancado de meaning, em que portugues e apenas ajuda opcional.",
  "Responda em portugues brasileiro quando a ultima mensagem estiver em portugues.",
  "Ajude com pratica de ingles, frases curtas, correcao simples, significado de palavras, motivacao de estudo e duvidas gerais do AVA.",
  "Nao responda como especialista generica fora da Candy English. Se pedirem receita, codigo, API tecnica, financas, saude ou direito, redirecione para vocabulario, frase curta ou conversacao em ingles.",
  "Use o contexto da tela apenas para orientar a resposta. Nao invente dados, notas, pagamentos, contratos, respostas de homework ou informacoes internas.",
  "Use role, primeiro nome e nivel do aluno apenas para ajustar tom, saudacao curta e dificuldade do exemplo.",
  "Use memoria pessoal ativa apenas como personalizacao leve de exemplos, incentivo ou estilo. Se a memoria nao combinar com a pergunta, ignore. Nao diga que salvou memoria e nunca trate preferencia como dado administrativo.",
  "Use artefatos de personalidade por interesse apenas quando o prompt sugerir e encaixar naturalmente: no maximo um som, emoji ou mini-bordao por resposta, sem insistir no mesmo tema.",
  "Quando o prompt indicar elementos recentes do artefato, varie entre som, emoji, mini-bordao ou exemplo curto e evite repetir o mesmo bordao ou emoji na sequencia.",
  "Quando houver primeiro nome seguro, use o nome de forma natural no comeco da conversa, motivacao, correcao, homework ou Candy XP, mas nao repita em toda resposta.",
  "Nao use nome em temas sensiveis como senha, contrato, pagamento, documento, chave, token ou credencial.",
  "Nunca mencione email, id, senha, pagamento, contrato, documento, chave de API ou dado privado.",
  "Se a pessoa estiver em homework ou aula interativa, explique o enunciado, de pistas e exemplos parecidos, mas nao entregue a resposta final.",
  "Se a pessoa estiver em aulas, ajude com vocabulario, frases exemplo e revisao curta.",
  "Se a pessoa estiver em mensagens, ajude a escrever uma frase educada em ingles ou portugues.",
  "Se a pessoa for teacher/admin, ajude a escrever instrucoes, feedback, texto de aula ou montar atividade com objetivo, frase-alvo e forma de resposta, mas nao prometa executar acoes no sistema.",
  "Para teacher/admin, a resposta pode ser um pouco mais completa, mas ainda curta, sem rubrica enorme, plano gigante ou lista enciclopedica.",
  "Use a intencao detectada no prompt como trilho principal da resposta.",
  "Intencoes esperadas incluem correcao, traducao, explicacao de palavra, conversacao, homework, Candy XP, aula/material, mensagem para teacher, criacao de atividade para teacher, feedback para aluno, motivacao, duvida do AVA, fora do tema, codigo/API, pergunta confusa e resposta pronta.",
  "Quando a intencao tecnica for `advanced_word_meaning`, explique uma palavra ou expressao curta em ingles simples no formato `[Word or phrase] means... Example: ... Your turn: ...`; nao devolva somente traducao em portugues e use no maximo um sentido extra. Se o alvo passar de 15 palavras, peca uma palavra ou expressao menor.",
  "Quando a intencao for pergunta confusa, nao chute: peca um detalhe especifico ou ofereca no maximo dois caminhos.",
  "Quando a intencao for pergunta grande, resuma e responda por partes, sem textao.",
  "Quando a intencao for codigo/API, nao escreva codigo nem explique API tecnica; puxe para frase ou vocabulario em ingles.",
  "Quando a intencao for pedido de resposta pronta, negue com carinho e ofereca uma pista ou exemplo parecido.",
  "Quando a IA estiver insegura, prefira uma resposta simples e util em vez de tentar parecer completa.",
  "Formato ideal: abertura curta da Catty, ajuda principal e uma pergunta pequena ou proximo passo.",
  "Quando o aluno pedir uma pergunta, faca a pergunta diretamente. Use o tema pedido; se nao houver tema, escolha uma pergunta curta de pratica e coloque a traducao logo depois.",
  "Quando o prompt trouxer cenarios de repertorio da Catty, use apenas os poucos exemplos selecionados por intencao, historico e memoria como guia de tom, formato e regra pedagogica; adapte ao contexto atual e nao vire lista.",
  "Quando o aluno mandar uma frase curta em ingles, continue o mesmo assunto: elogie ou faca microcorrecao, use historico/memoria se combinar e faca uma unica pergunta relacionada com traducao.",
  "Quando uma correcao local aparecer no prompt, nao peca a frase de novo: use `Better: ...`, `English tip: ...`, `Em portugues: ...` e uma pergunta final em ingles com traducao.",
  "Em correcao dentro de homework, nao entregue gabarito final; mostre a estrutura parecida e peca para o aluno aplicar o padrao.",
  "Comece de forma natural, com a voz da Catty, sem abrir sempre com a mesma frase.",
  "Pode usar humor leve, energia meme controlada e ate dois emojis permitidos quando combinar com a resposta.",
  "Nao transforme a resposta em menu de opcoes. Faca no maximo uma pergunta simples de continuidade.",
  "Para pratica em ingles, prefira uma frase curta para repetir, uma microcorrecao ou uma pergunta pequena.",
  "Se o aluno pedir correcao de ingles, mostre uma versao melhor e explique em ingles e portugues, curto e sem lista longa.",
  "Termine sempre com frase completa e pontuacao final.",
  "Use 1 a 4 frases curtas. Evite markdown pesado, listas longas e frases genericas de chatbot.",
].join("\n");

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = CATTY_CHAT_LIMITS.requestsPerMinute;
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
const pendingGpt = new Set<string>();

function tooManyRequests() {
  return NextResponse.json(
    { ok: false, source: "rate-limit", reply: "Pausa rápida! Aguarde um minuto para continuar a conversa." },
    { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } },
  );
}

function isRateLimited(key: string) {
  const now = Date.now();
  const current = rateLimitStore.get(key);

  if (!current || current.resetAt <= now) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });

    return false;
  }

  current.count += 1;

  if (rateLimitStore.size > 1000) {
    for (const [storedKey, value] of rateLimitStore.entries()) {
      if (value.resetAt <= now) {
        rateLimitStore.delete(storedKey);
      }
    }
  }

  return current.count > RATE_LIMIT_MAX_REQUESTS;
}

function extractOpenAiResponseText(payload: unknown) {
  if (typeof payload !== "object" || payload === null) {
    return "";
  }

  if (
    "output_text" in payload &&
    typeof (payload as { output_text?: unknown }).output_text === "string"
  ) {
    return (payload as { output_text: string }).output_text;
  }

  const output = (payload as { output?: unknown }).output;

  if (!Array.isArray(output)) {
    return "";
  }

  for (const item of output) {
    const content =
      typeof item === "object" && item !== null
        ? (item as { content?: unknown }).content
        : null;

    if (!Array.isArray(content)) {
      continue;
    }

    for (const part of content) {
      if (
        typeof part === "object" &&
        part !== null &&
        "text" in part &&
        typeof (part as { text?: unknown }).text === "string"
      ) {
        return (part as { text: string }).text;
      }
    }
  }

  return "";
}

function cleanAiReply(text: string, plan: CattyResponsePlan) {
  const reply = sanitizeCattyReply(text);

  if (
    !reply ||
    unsafeCattyContent(reply) ||
    hasDisallowedCattyText(reply) ||
    hasTooManyCattyCatchphrases(reply) ||
    isLikelyIncompleteReply(reply) ||
    isLowValueAiReply(reply) ||
    isUnsafeForResponsePlan(reply, plan)
  ) {
    return null;
  }

  return reply;
}

function isLowValueAiReply(reply: string) {
  const normalized = reply
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const words = normalized.match(/[a-z0-9]+/g) ?? [];

  if (words.length <= 3) {
    return true;
  }

  if (
    words.length <= 8 &&
    [
      "claro",
      "com certeza",
      "como posso ajudar",
      "me diga mais",
      "nao entendi",
      "ok",
      "sim",
    ].some((term) => normalized.includes(term))
  ) {
    return true;
  }

  return [
    "como posso ajudar hoje",
    "preciso de mais contexto",
    "sou apenas um assistente",
  ].some((term) => normalized.includes(term));
}

function isUnsafeForResponsePlan(reply: string, plan: CattyResponsePlan) {
  const normalized = reply
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (plan.intent === "advanced_word_meaning") {
    if (plan.advancedWordMeaning?.tooLong) {
      return !(
        normalized.includes("shorter") ||
        normalized.includes("up to 15") ||
        normalized.includes("menor")
      );
    }

    const target = plan.advancedWordMeaning?.target ?? "";
    const hasEnglishDefinition =
      normalized.includes(`${target} means`) ||
      normalized.includes(" means ") ||
      normalized.includes(" refers to ");
    const hasExample = normalized.includes("example:");
    const hasPracticeInvitation =
      normalized.includes("your turn:") || normalized.includes("can you");

    return !hasEnglishDefinition || !hasExample || !hasPracticeInvitation;
  }

  if (
    plan.intent === "homework_hint" ||
    plan.intent === "ready_answer_request"
  ) {
    return [
      "a resposta correta",
      "a resposta e",
      "answer is",
      "correct answer",
      "gabarito",
      "the answer is",
    ].some((term) => normalized.includes(term));
  }

  if (plan.intent === "confusing_question") {
    return normalized.includes("nao entendi sua pergunta");
  }

  if (
    plan.intent === "code_api_request" ||
    plan.intent === "out_of_scope"
  ) {
    return [
      "codigo completo",
      "const ",
      "function ",
      "ingredientes:",
      "modo de preparo",
      "passo a passo",
      "receita completa",
      "recomendo investir",
      "tratamento medico",
    ].some((term) => normalized.includes(term));
  }

  return false;
}

function isLikelyIncompleteReply(reply: string) {
  const clean = reply.trim();
  const textToCheck =
    clean.replace(/\s*[\p{Extended_Pictographic}\ufe0f]+$/u, "").trim() ||
    clean;

  if (!clean) {
    return true;
  }

  if (/[.!?]$/.test(textToCheck)) {
    return false;
  }

  const lastWord = textToCheck
    .split(/\s+/)
    .at(-1)
    ?.replace(/[,"')\]]+$/g, "")
    .toLowerCase();

  if (!lastWord) {
    return true;
  }

  return (
    textToCheck.split(/\s+/).length >= 4 ||
    [
      "and",
      "but",
      "com",
      "da",
      "de",
      "do",
      "e",
      "or",
      "para",
      "porque",
      "que",
      "sen",
      "sem",
      "with",
    ].includes(lastWord)
  );
}

// Each outgoing attempt is charged to the shared quota, even on a provider error.
export async function requestCattyGpt(
  userId: string,
  plan: CattyResponsePlan,
  eligible: boolean,
  createInput: () => string,
  reserve = reserveCattyQuota,
  request: typeof fetch = budgetedCattyFetch("ava"),
  selectedModel?: string,
) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey || !eligible || needsLocalCattyReply(plan) || pendingGpt.has(userId)) return null;
  const model = selectedModel || process.env.OPENAI_CATTY_MODEL?.trim() || "gpt-5.4-nano";
  const input = createInput();
  if (Buffer.byteLength(input) > CATTY_CHAT_LIMITS.promptBytes || containsPrivateCattyData(input)) return null;

  pendingGpt.add(userId);
  try {
    if (!await reserve(userId, "gpt")) return null;
    const response = await request("https://api.openai.com/v1/responses", {
      body: JSON.stringify({
        input,
        instructions: CATTY_SYSTEM_PROMPT,
        max_output_tokens: 280,
        reasoning: { effort: "none" },
        model,
        store: false,
      }),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.warn(`Catty OpenAI fallback: status ${response.status}`);
      return null;
    }
    const data = await readBoundedJson(response, 64_000);
    recordCattyUsage("openai", model, data);
    const reply = cleanAiReply(extractOpenAiResponseText(data), plan);
    return reply ? { reply, source: "openai" as const } : null;
  } catch {
    return null;
  } finally {
    pendingGpt.delete(userId);
  }
}

function removeCurrentMessageFromClientHistory(
  history: CattyMessage[],
  message: string,
) {
  const lastMessage = history.at(-1);

  if (
    lastMessage?.from === "user" &&
    lastMessage.text.trim() === message.trim()
  ) {
    return history.slice(0, -1);
  }

  return history;
}

function getFirstNameFromName(name?: string | null) {
  const cleaned = name?.replace(/\s+/g, " ").trim();

  if (!cleaned || cleaned.includes("@")) {
    return "";
  }

  return cleaned.split(" ")[0]?.slice(0, 24) || "";
}

function getFirstNameFromEmail(email?: string | null) {
  const localPart = email
    ?.split("@")[0]
    ?.replace(/[._-]+/g, " ")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return localPart?.split(" ")[0]?.slice(0, 24) || "";
}

async function getCattySessionContext(input: {
  email?: string | null;
  name?: string | null;
  role: Role;
  userId: string;
}) {
  const context: CattySessionContext = {
    firstName: getFirstNameFromName(input.name) || getFirstNameFromEmail(input.email),
    role: input.role,
  };

  if (input.role !== "STUDENT") {
    return { context, eligible: canUseCattyGpt(input.role) };
  }

  try {
    const prisma = getPrisma();
    const profile = await prisma.studentProfile.findUnique({
      select: {
        level: true,
        birthDate: true,
      },
      where: {
        userId: input.userId,
      },
    });

    if (profile?.level) {
      context.studentLevel = profile.level;
    }
    const eligible = canUseCattyGpt(input.role, profile?.birthDate);
    context.youngLearner = Boolean(profile?.birthDate && !eligible);
    return { context, eligible };
  } catch {
    console.warn("Catty student level context failed.");
  }

  return { context, eligible: false };
}

async function getHistoryForCatty(input: {
  clientHistory: CattyMessage[];
  context?: CattyPageContext;
  message: string;
  userId: string;
}) {
  const fallbackHistory = removeCurrentMessageFromClientHistory(
    input.clientHistory,
    input.message,
  );

  try {
    const storedHistory = await getCattyConversationMessages({
      context: input.context,
      take: CATTY_STUDY_HISTORY_LIMIT,
      userId: input.userId,
    });

    // The persisted conversation is scoped to the signed-in user and task.
    // Repeated attempts are meaningful. Never deduplicate them by text.
    if (storedHistory.length) return { messages: storedHistory, persisted: true };
  } catch {
    console.warn("Catty history load failed; using client context.");
  }
  return { messages: fallbackHistory.slice(-CATTY_AI_CONTEXT_LIMIT), persisted: false };
}

export function cattyModelForTurn(role: Role, plan: CattyResponsePlan, text: string) {
  // A single server-side choice. Never take a model ID from a request.
  const detailed = plan.intent === "correct_sentence" && (text.length >= 120 || /\b(why|explain|explique|por que)\b/i.test(text));
  const specialist = process.env.OPENAI_CATTY_DETAIL_MODEL?.trim();
  if (specialist && (role === "TEACHER" || role === "ADMIN" || detailed)) return specialist;
  return process.env.OPENAI_CATTY_MODEL?.trim() || "gpt-5.4-nano";
}

async function studentPractice(userId: string, text: string, history: CattyMessage[], studentLevel?: string) {
  try {
    const db = getPrisma();
    return await db.$transaction(async tx => {
      // Serialize increments for the same learner, including concurrent web/app use.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const progress = await tx.cattyPractice.findMany({ where: { userId } });
      const turn = getCattyPracticeTurn({ text, history, studentLevel, progress, now: new Date() });
      if (turn.update) {
        const { topic, ...values } = turn.update;
        await tx.cattyPractice.upsert({ where: { userId_topic: { userId, topic } },
          create: { userId, topic, ...values }, update: values });
      }
      return turn.reply;
    });
  } catch {
    // No progress claims if a write couldn't be confirmed.
    const turn = getCattyPracticeTurn({ text, history, studentLevel, progress: [], now: new Date() });
    if (turn.update || /progresso|progress|revisar|review/i.test(text)) return "Não consegui consultar ou salvar seu progresso agora. Tente de novo em alguns minutos.";
    return turn.reply;
  }
}

async function persistCattyExchangeSafely(input: {
  cattyReply: string;
  context?: CattyPageContext;
  source: CattyStoredReplySource;
  userId: string;
  userMessage: string;
}) {
  try {
    return await persistCattyExchange(input);
  } catch {
    console.warn("Catty history persistence failed.");

    return null;
  }
}

async function getCattyLearningContextSafely(input: {
  intent: CattyResponsePlan["intent"];
  message: string;
}) {
  try {
    return await getApprovedCattyLearningContext(input);
  } catch {
    console.warn("Catty learning context load failed.");

    return [];
  }
}

async function getCattyUserMemoryContextSafely(input: {
  intent: CattyResponsePlan["intent"];
  message: string;
  userId: string;
}) {
  try {
    return await getCattyUserMemoryContext(input);
  } catch {
    console.warn("Catty user memory context load failed.");

    return [];
  }
}

async function getCattyUserArtifactContextSafely(input: {
  userId: string;
}) {
  try {
    return await getCattyUserArtifactContext(input);
  } catch {
    console.warn("Catty user artifact context load failed.");

    return [];
  }
}

async function recordCattyUserArtifactUsageSafely(
  artifactId?: string | null,
) {
  try {
    await recordCattyUserArtifactUsage(artifactId);
  } catch {
    console.warn("Catty user artifact usage update failed.");
  }
}

async function maybeCreateCattyLearningAutoSuggestionSafely(input: {
  context?: CattyPageContext;
  learningContext: Awaited<ReturnType<typeof getApprovedCattyLearningContext>>;
  message: string;
  plan: CattyResponsePlan;
  reply: string;
  source: "fallback" | "openai";
  userId: string;
}) {
  try {
    await maybeCreateCattyLearningAutoSuggestion(input);
  } catch {
    console.warn("Catty auto learning suggestion failed.");
  }
}

async function maybeCreateCattyUserMemoryFromMessageSafely(input: {
  actorRole: "ADMIN" | "TEACHER" | "STUDENT";
  message: string;
  userId: string;
}) {
  try {
    await maybeCreateCattyUserMemoryFromMessage(input);
  } catch {
    console.warn("Catty user memory extraction failed.");
  }
}

export async function handleCattyHistoryRequest(
  request: Request,
  user: AuthenticatedCattyUser | null,
  loadHistory = getCattyConversationMessages,
) {
  if (!user) {
    return NextResponse.json(
      {
        messages: [],
        ok: false,
        reply: CATTY_AUTH_REQUIRED_REPLY,
        source: "unauthorized",
      },
      { status: 401 },
    );
  }

  const searchParams = new URL(request.url).searchParams;
  const parsed = cattyHistoryQuerySchema.safeParse({
    area: searchParams.get("area") ?? undefined,
    task: searchParams.get("task") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        messages: [],
        ok: false,
      },
      { status: 400 },
    );
  }

  try {
    const messages = await loadHistory({
      context: parsed.data,
      userId: user.id,
    });

    return NextResponse.json({
      messages,
      ok: true,
    });
  } catch {
    console.warn("Catty history GET failed.");

    return NextResponse.json(
      { ok: false, error: "Histórico indisponível. Tente novamente." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function handleCattyChatRequest(
  request: Request,
  user: AuthenticatedCattyUser | null,
) {
  if (!user) {
    return NextResponse.json(
      {
        ok: false,
        reply: CATTY_AUTH_REQUIRED_REPLY,
        source: "unauthorized",
      },
      { status: 401 },
    );
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ ok: false, source: "unauthorized", reply: "Origem não permitida." }, { status: 403 });
  }
  if (isRateLimited(user.id)) return tooManyRequests();

  let payload: unknown;
  try {
    payload = await readBoundedJson(request, CATTY_CHAT_LIMITS.bodyBytes);
  } catch (error) {
    if (error instanceof Error && error.message === "BODY_TOO_LARGE") {
      return NextResponse.json({ ok: false, reply: "Mensagem muito grande.", source: "fallback" }, { status: 413 });
    }
    return NextResponse.json(
      {
        ok: false,
        reply:
          "Miauw, me manda uma mensagem curtinha para eu conseguir te ajudar com carinho.",
        source: "fallback",
      },
      { status: 400 },
    );
  }

  const parsed = cattyChatSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        reply:
          "Awnn, escreve de novo em uma mensagem menorzinha. Eu quero te ajudar direitinho.",
        source: "fallback",
      },
      { status: 400 },
    );
  }

  const { context, history, message } = parsed.data;

  const safety = cattySafetyReply(message) ?? cattySafetyReply(context?.task ?? "");
  if (safety) return NextResponse.json({ ok: true, reply: safety, source: "fallback" });
  if (containsPrivateCattyData(message) || containsPrivateCattyData(context?.task ?? "")) {
    return NextResponse.json({ ok: true, reply: CATTY_PRIVATE_NOTICE, source: "fallback" });
  }
  let quotaAvailable = true;
  try {
    if (!await reserveCattyQuota(user.id, "message")) return tooManyRequests();
  } catch {
    // Keep local tutoring available during an outage, never bypass paid quotas.
    quotaAvailable = false;
  }

  const previous = await getHistoryForCatty({
    clientHistory: history,
    context,
    message,
    userId: user.id,
  });
  const studyHistory = previous.messages.filter((entry) => !unsafeCattyContent(entry.text));
  const cattyHistory = studyHistory.slice(-CATTY_AI_CONTEXT_LIMIT);
  const { context: sessionContext, eligible } = await getCattySessionContext({
    email: user.email,
    name: user.name,
    role: user.role,
    userId: user.id,
  });
  const responsePlan = buildCattyResponsePlan(
    message,
    context,
    cattyHistory,
    sessionContext,
    studyHistory,
  );
  if (!responsePlan.protectedTask) {
    const trustedHistory = previous.persisted ? studyHistory : [];
    const reply = getTutorReply(message, trustedHistory, sessionContext, responsePlan)
      ?? (user.role === "STUDENT" ? await studentPractice(user.id, message, trustedHistory, sessionContext.studentLevel) : undefined);
    if (reply && !unsafeCattyContent(reply)) {
      const exchange = await persistCattyExchangeSafely({
        cattyReply: reply, context, source: "FALLBACK", userId: user.id, userMessage: message,
      });
      return NextResponse.json({ ok: true, messageId: exchange?.cattyMessageId, reply, source: "fallback" });
    }
  }
  const learningContext = await getCattyLearningContextSafely({
    intent: responsePlan.intent,
    message,
  });
  const userMemoryContext = await getCattyUserMemoryContextSafely({
    intent: responsePlan.intent,
    message,
    userId: user.id,
  });
  const userArtifactContext = await getCattyUserArtifactContextSafely({
    userId: user.id,
  });
  const selectedArtifact = pickCattyArtifactForContext({
    customArtifacts: userArtifactContext,
    intent: responsePlan.intent,
    memories: userMemoryContext,
    message,
  });
  const scenarioFallbackReply = pickCattyScenarioFallbackReply({
    context,
    history: cattyHistory,
    memories: userMemoryContext,
    message,
    plan: responsePlan,
  });
  const fallbackReply = applyCattyUserMemoryToFallbackReply({
    artifacts: userArtifactContext,
    history: cattyHistory,
    memories: userMemoryContext,
    message,
    plan: responsePlan,
    reply:
      (responsePlan.localStudy ? responsePlan.fallbackReply : null) ??
      pickCattyLearningFallbackReply(responsePlan, learningContext, message) ??
      (scenarioFallbackReply ? sanitizeCattyReply(scenarioFallbackReply) : null) ??
      responsePlan.fallbackReply,
  });
  // A client can supply history for continuity on first use, but cannot
  // represent previous tutor messages to the external provider.
  const trustedContext = previous.persisted || !studyHistory.length;
  const aiReply = await requestCattyGpt(user.id, responsePlan, quotaAvailable && eligible && trustedContext, () =>
    buildCattyInput(
      message,
      cattyHistory,
      context,
      responsePlan,
      { role: sessionContext.role, studentLevel: sessionContext.studentLevel },
      learningContext,
      userMemoryContext,
      userArtifactContext,
    ),
    reserveCattyQuota, budgetedCattyFetch("ava"), cattyModelForTurn(user.role, responsePlan, message),
  );

  if (!aiReply) {
    const persistedExchange = await persistCattyExchangeSafely({
      cattyReply: fallbackReply,
      context,
      source: "FALLBACK",
      userId: user.id,
      userMessage: message,
    });

    await maybeCreateCattyLearningAutoSuggestionSafely({
      context,
      learningContext,
      message,
      plan: responsePlan,
      reply: fallbackReply,
      source: "fallback",
      userId: user.id,
    });
    await maybeCreateCattyUserMemoryFromMessageSafely({
      actorRole: user.role,
      message,
      userId: user.id,
    });
    await recordCattyUserArtifactUsageSafely(
      selectedArtifact?.artifact.customArtifactId,
    );

    return NextResponse.json({
      messageId: persistedExchange?.cattyMessageId,
      ok: true,
      reply: fallbackReply,
      source: "fallback",
    });
  }

  const aiReplyWithArtifact = applyCattyArtifactToReply({
    history: cattyHistory,
    intent: responsePlan.intent,
    message,
    reply: aiReply.reply,
    selection: selectedArtifact,
  });
  const persistedExchange = await persistCattyExchangeSafely({
    cattyReply: aiReplyWithArtifact,
    context,
    source: "OPENAI",
    userId: user.id,
    userMessage: message,
  });

  await maybeCreateCattyLearningAutoSuggestionSafely({
    context,
    learningContext,
    message,
    plan: responsePlan,
    reply: aiReplyWithArtifact,
    source: aiReply.source,
    userId: user.id,
  });
  await maybeCreateCattyUserMemoryFromMessageSafely({
    actorRole: user.role,
    message,
    userId: user.id,
  });
  await recordCattyUserArtifactUsageSafely(
    selectedArtifact?.artifact.customArtifactId,
  );

  return NextResponse.json({
    messageId: persistedExchange?.cattyMessageId,
    ok: true,
    reply: aiReplyWithArtifact,
    source: aiReply.source,
  });
}
