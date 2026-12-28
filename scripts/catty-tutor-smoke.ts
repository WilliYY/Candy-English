import assert from "node:assert/strict";
import type { CattyPracticeProgress } from "../src/lib/catty-practice";

// Standalone process. Install the in-memory store and deny network access before loading the handler.
delete process.env.DATABASE_URL;
process.env.OPENAI_API_KEY = "fixture-only";
let externalRequests = 0;
globalThis.fetch = async () => {
  externalRequests++;
  throw new Error("Rede bloqueada no teste local da Catty.");
};

type Stored = { role: "USER" | "CATTY"; text: string; id: string };
type Conversation = { where: { userId_contextKey: { userId: string; contextKey: string } } };

const history = new Map<string, Stored[]>();
const progress = new Map<string, Map<string, CattyPracticeProgress>>();
const quotaKinds: string[] = [];
let studentReads = 0;
let messageCount = 0;

function key({ where: { userId_contextKey: { userId, contextKey } } }: Conversation) {
  return userId + "/" + contextKey;
}

const prisma = {
  $transaction: (run: (tx: unknown) => Promise<unknown>): Promise<unknown> => run(prisma),
  $executeRaw: async (_sql: TemplateStringsArray, quotaKey: string) => {
    quotaKinds.push(quotaKey.split(":")[0]);
    return 1;
  },
  $queryRaw: async () => [],
  studentProfile: {
    findUnique: async () => {
      studentReads++;
      return { level: "A1", birthDate: new Date(Date.UTC(new Date().getUTCFullYear() - 10, 0, 1)) };
    },
  },
  cattyConversation: {
    upsert: async (args: Conversation) => ({ id: key(args) }),
    findUnique: async (args: Conversation & { select: { messages: { take: number } } }) => ({
      messages: history.get(key(args))?.slice(-args.select.messages.take).reverse() ?? [],
    }),
  },
  cattyMessage: {
    create: async ({ data }: { data: Omit<Stored, "id"> & { conversationId: string } }) => {
      const id = String(++messageCount);
      const messages = history.get(data.conversationId) ?? [];
      messages.push({ id, role: data.role, text: data.text });
      history.set(data.conversationId, messages);
      return { id };
    },
    findMany: async () => [], // Test conversations stay below the retention limit.
  },
  cattyPractice: {
    findMany: async ({ where }: { where: { userId: string } }) => Array.from(progress.get(where.userId)?.values() ?? []),
    upsert: async ({ create }: { create: CattyPracticeProgress & { userId: string } }) => {
      const topics = progress.get(create.userId) ?? new Map<string, CattyPracticeProgress>();
      topics.set(create.topic, create);
      progress.set(create.userId, topics);
    },
  },
  cattyLearningItem: { findMany: async () => [] },
  cattyLearningFeedback: { findFirst: async () => null, create: async () => ({ id: "suggestion" }) },
  cattyUserMemory: { findMany: async () => [] },
  cattyUserArtifact: { findMany: async () => [] },
};
Object.assign(globalThis, { prisma });

async function run() {
  const { handleCattyChatRequest } = await import("../src/lib/catty-chat-handler");
  let turns = 0;
  const failures: string[] = [];
  async function check(message: string, expected: RegExp, user = "student-a", task = "practice", absent?: RegExp) {
    const request = new Request("https://candy.example/api/catty/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, context: { area: "student", task }, history: [] }),
    });
    const response = await handleCattyChatRequest(request, { id: user, name: "Teste", role: "STUDENT" });
    const body = await response.json();
    turns++;
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.source, "fallback");
    assert.ok(body.messageId, "A resposta deve ser salva pelo handler.");
    if (!expected.test(body.reply) || absent?.test(body.reply)) {
      failures.push(message + " → " + body.reply);
    }
  }

  await check("Corrija: I go to school yesterday.", /I went to school yesterday/i);
  await check("E como fica na negativa?", /I did(?:n't|n’t| not) go to school yesterday/i);
  await check("E se for uma pergunta?", /Did I go to school yesterday\?/i);
  const school = /\b(?:school|yesterday|escola|ontem)\b/i;
  await check("E como fica na negativa?", /\S/, "student-b", "practice", school);
  await check("E como fica na negativa?", /\S/, "student-a", "other", school);
  await check("Como se fala cachorro em inglês?", /\bdog\b/i);
  await check("Me explica o verbo to be?", /\bam\b[\s\S]*\b(?:is|are)\b/i);
  await check("Qual a diferença entre fun e funny?", /divertid.*engraçad/i);
  await check("Simular restaurante", /restaurant/i);
  await check("Could I get two coffees to go?", /order will be ready soon/i);
  await check("Pronúncia no hotel", /^Pronúncia · hotel\n/);
  assert.ok([...history.values()].flat().some(row => row.role === "CATTY" && row.text.startsWith("Pronúncia · hotel\n")));
  await check("Explain present perfect.", /past participle/);
  await check("Quiz me", /^Try this .*never seen snow/);
  await check("Hint", /past participle/);
  await check("have", /I have never seen snow/);
  await check("Me dá a resposta pronta do homework.", /pista|dica|exemplo parecido|hint/i, "student-a", "homework");

  assert.equal(history.size, 4, "O armazenamento deve separar as contas e as tarefas.");
  assert.equal(messageCount, turns * 2);
  assert.equal(studentReads, turns);
  assert.equal(externalRequests, 0);
  assert.deepEqual(quotaKinds, Array(turns).fill("chat"), "Alunos menores de 13 anos não devem reservar chamadas externas.");
  assert.equal(failures.length, 0, failures.join("\n"));
  console.log("Catty tutor OK · " + turns + " turnos, 2 alunos fictícios, 4 conversas, zero chamadas externas.");
}

run().catch((error: unknown) => {
  console.error(error instanceof assert.AssertionError ? error.message : "Falha ao executar o teste isolado da Catty.");
  process.exitCode = 1;
});
