import type { CattyMessage } from "./catty";
import { falseFriendReply } from "./catty-practice-words";

// Only a bounded window of the same conversation is used for local practice.
export const CATTY_STUDY_HISTORY_LIMIT = 32;

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[’]/g, "'").replace(/[?!.,:;]+/g, " ").trim()
    .replace(/^(?:hey |oi )?catty\s+/, "").replace(/\s+/g, " ");
}

function levelBand(level?: string) {
  const value = normalize(level ?? "");
  if (/\b(c[12]|avancado|advanced|proficient)\b/.test(value)) return 2;
  if (/\b(b[12]|intermediario|intermediate)\b/.test(value)) return 1;
  return 0;
}

export function cattyTeachingGuide(level?: string) {
  return [
    "Use palavras do dia a dia, um exemplo curto e uma pergunta de cada vez.",
    "Peça uma frase completa em inglês e explique uma diferença de uso por vez.",
    "Explore registro e naturalidade em inglês. Aceite alternativas idiomáticas e peça uma reformulação.",
  ][levelBand(level)];
}

const orders = [
  { item: /\b(?:cafe|coffee)\b/, single: "a coffee", plural: "coffees" },
  { item: /\b(?:cha|tea)\b/, single: "a tea", plural: "teas" },
  { item: /\b(?:agua|water)\b/, single: "a glass of water", plural: "glasses of water" },
  { item: /\b(?:suco de laranja|orange juice)\b/, single: "an orange juice", plural: "orange juices" },
  { item: /\b(?:sanduiche|sandwich)\b/, single: "a sandwich", plural: "sandwiches" },
];

function lastOrder(turns: string[]) {
  for (const turn of turns.slice().reverse()) {
    if (/^(?:e se (?:for|forem|fossem)|e com|e mais|what (?:if|about)|mais formal|mais educado)\b/.test(turn)) continue;
    if (/^(?:ok|sim|yes|obrigad[oa]|thanks|entendi|legal|e depois|beleza)$/.test(turn)) continue;
    if (!/\b(?:peco|pedir|pedido|pediria|pedindo|pedimos|order|i'd like|i would like|can i (?:get|have)|could i (?:get|have))\b/.test(turn)) return;
    const matches = orders.filter(({ item }) => item.test(turn));
    if (matches.length === 1) return matches[0];
    return;
  }
}

function orderReply(message: string, turns: string[], level: number) {
  const quantity = message.match(/^(?:e (?:se (?:for|forem|fosse|fossem)|com|para)|what (?:if (?:i want|i wanted|there were)|about)|how about) (dois|duas|two|2|tres|three|3)(?: em ingles)?$/);
  const polite = /^(?:e )?(?:(?:de um jeito )?mais (?:educado|formal|gentil)|more politely)$/.test(message);
  const initial = /^(?:como (?:eu )?(?:peco|pedir|pediria)|how (?:do|can) i order) (?:um |uma |a |an )?(?:cafe|coffee|cha|tea|agua|water|suco de laranja|orange juice|sanduiche|sandwich)(?: em ingles)?$/.test(message);
  const direct = message.match(/^(?:como (?:eu )?(?:peco|pedir|pediria|posso pedir)|how (?:do|can) i order) (dois|duas|two|2|tres|three|3) (cafes|coffees|chas|teas|copos de agua|glasses of water|sanduiches|sandwiches|sucos de laranja|orange juices)(?: em ingles)?$/);
  if (direct) {
    const amount = /^(?:three|tres|3)$/.test(direct[1]) ? "three" : "two";
    const item = /^(?:cafes|coffees)$/.test(direct[2]) ? "coffees" : /^(?:chas|teas)$/.test(direct[2]) ? "teas" :
      /water|agua/.test(direct[2]) ? "glasses of water" : /laranja|orange/.test(direct[2]) ? "orange juices" : "sandwiches";
    return "“Could I have " + amount + " " + item + ", please?” " +
      (message.startsWith("how") ? "Try changing the number." : "Para levar, acrescente “to go” antes de “please”.");
  }
  if (!quantity && !polite && !initial) return;
  const order = lastOrder(initial ? [message] : turns);
  if (!order) return;
  const count = quantity?.[1] ?? (polite ? turns.at(-1)?.match(/\b(dois|duas|two|2|tres|three|3)$/)?.[1] : undefined);
  const number = count && /^(tres|three|3)$/.test(count) ? "three" : "two";
  const item = count ? number + " " + order.plural : order.single;
  const example = "Could I have " + item + ", please?";
  const english = /^(?:how|what|more)\b/.test(message);
  if (polite) return "“May I have " + item + ", please?” " +
    (english ? "That sounds a little more formal." : "Com “May I”, o pedido fica um pouco mais formal.");
  if (level === 2) return "“" + example + "” How would you make that sound more casual at a busy café?";
  if (level === 1) return "“" + example + "” Now try ordering the same thing to go.";
  return "“" + example + "” " + (english ? "Try it with a different number." :
    count ? "Para pedir " + (number === "two" ? "dois" : "três") + ", use “" + number + " " + order.plural + "”." :
      "“Could I have…?” é um jeito educado de pedir. E se fossem dois?");
}

// Exercises and answers are fixed. Never quote earlier user messages or personal details.
const practice = [
  {
    id: "agree",
    label: "Agree",
    cue: "agree",
    error: /^(?:i am|i'm|you are|you're|we are|they are|he is|she is) (?:not )?agree\b/,
    solved: /^(?:(?:i|you|we|they) agree|(?:he|she) agrees)(?: with .+)?$/,
    exercise: ["I ___ with you.", "She ___ with the plan.", "Neither of them ___ with the proposal."],
    answer: ["agree", "agrees", "agrees"],
    hint: "“Agree” já é verbo. Confira se o sujeito pede a forma com -s.",
    englishHint: "“Agree” is a verb. Does it need an -s with this subject?",
  },
  {
    id: "age",
    label: "To be para idade",
    cue: "be",
    error: /^(?:i|you|we|they|he|she) (?:have|has) \d{1,2} years(?: old)?$/,
    solved: /^(?:i am|i'm|you are|we are|they are|he is|she is) \d{1,2}(?: years old)?$/,
    exercise: ["I ___ ten years old.", "My cousins ___ both twelve.", "How old ___ you when you started school?"],
    answer: ["am", "are", "were"],
    hint: "Para falar de idade em inglês, use o verbo “to be”. Observe o sujeito e o tempo da frase.",
    englishHint: "Use “be” for age. Check the subject and tense.",
  },
  {
    id: "hungry",
    label: "Adjetivo hungry",
    cue: "hunger → adjective",
    error: /^(?:i am|i'm|you are|we are|they are|he is|she is) with hunger$/,
    solved: /^(?:i am|i'm|you are|we are|they are|he is|she is) hungry$/,
    exercise: ["I'm ___ and I want a snack.", "We skipped lunch, so we're really ___.", "By the time we sat down to eat, I was extremely ___."],
    answer: ["hungry", "hungry", "hungry"],
    hint: "Para dizer que está com fome, procure o adjetivo de “hunger”.",
    englishHint: "Use the adjective that comes from “hunger”.",
  },
  {
    id: "past-go",
    label: "Passado de go",
    cue: "go",
    error: /^(?:i|you|he|she|we|they) go\b.*\byesterday$/,
    solved: /^(?:i|you|he|she|we|they) went\b.*\byesterday$/,
    exercise: ["I ___ to school yesterday.", "Last week, we ___ to the beach.", "We ___ abroad twice before settling here."],
    answer: ["went", "went", "went"],
    hint: "Use o passado simples de “go”. É um verbo irregular.",
    englishHint: "Use the simple past of “go”. It's irregular.",
  },
  {
    id: "since-for",
    label: "Since e for",
    cue: "since / for",
    error: /^(?:i've|i have|we've|we have) (?:lived|worked|studied|been) .*\bsince (?:a|one|two|three|\d+) (?:days?|months?|years?)$/,
    solved: /^(?:i've|i have|we've|we have) (?:lived|worked|studied|been) .*\bfor (?:a|one|two|three|\d+) (?:days?|months?|years?)$/,
    exercise: ["I've lived here ___ two years.", "She's worked here ___ March.", "They haven't spoken ___ they left school."],
    answer: ["for", "since", "since"],
    hint: "“Since” indica quando algo começou. “For” indica a duração. A lacuna pede um ponto no tempo ou um período?",
    englishHint: "“Since” marks a starting point. “For” describes a duration. Which one fits?",
  },
  {
    id: "do-does",
    label: "Do e does",
    cue: "do / does",
    error: /^(?:do (?:he|she|it)|does (?:you|we|they|i)) (?:like|play|speak|know|want|need|work)\b/,
    solved: /^(?:does (?:he|she|it)|do (?:you|we|they|i)) (?:like|play|speak|know|want|need|work)\b/,
    exercise: ["___ she like music?", "How often ___ they play tennis?", "What ___ each of the speakers suggest?"],
    answer: ["Does", "do", "does"],
    hint: "Na pergunta no presente, veja se o sujeito corresponde a “he”, “she” ou “it”.",
    englishHint: "Look at the subject. Would you replace it with he, she or it?",
  },
  {
    id: "past-simple",
    label: "Passado simples",
    cue: "play / played",
    error: /^did (?:i|you|he|she|we|they) (?:played|worked|visited|studied|watched|went)\b/,
    solved: /^did (?:i|you|he|she|we|they) (?:play|work|visit|study|watch|go)\b/,
    exercise: ["Did you ___ soccer?", "Why didn't Jo ___ the guitar?", "Which part did the new actor ___ in the final rehearsal?"],
    answer: ["play", "play", "play"],
    hint: "“Did” já marca o passado. Qual é a forma básica do verbo?",
    englishHint: "“Did” already marks the past. What's the base form of the verb?",
  },
];

function practicePrompt(topic: typeof practice[number], level: number, english: boolean) {
  return (english ? "Fill in the blank. “" : "Complete a lacuna em “") +
    topic.exercise[level] + "” (" + topic.cue + ")";
}

function reviewReply(message: string, history: CattyMessage[], level: number) {
  if (/^(?:(?:qual (?:e )?a diferenca entre|quando (?:uso|usar)|me explica|what's the difference between) )?(?:since (?:e|ou|and|vs) for|for (?:e|ou|and|vs) since)$/.test(message)) {
    const english = message.startsWith("what's");
    return (english ? "Use “since” for a starting point (since Monday) and “for” for a duration (for three days)." :
      "“Since” marca o início, como em “since Monday” (desde segunda). “For” indica a duração, como em “for three days” (por três dias).") +
      " " + practicePrompt(practice.find((topic) => topic.cue === "since / for")!, level, english);
  }
  const review = /^(?:vamos revisar(?: meus erros)?|(?:quero )?revisar(?: meus erros)?|revise meus erros|o que (?:eu )?errei|review my mistakes|what did i get wrong|revisao|outra revisao)$/.test(message);
  const practiceRequest = /^(?:vamos praticar|quero praticar|mais um exercicio|let's practice)$/.test(message);
  const pending = new Map<typeof practice[number], number>();
  let current: { exercise: string; answer: string; topic: typeof practice[number] } | undefined;
  let turn = 0;
  for (const entry of history) {
    if (entry.from === "catty") {
      current = undefined;
      for (const topic of practice) {
        const index = topic.exercise.findIndex((exercise) => entry.text.includes("“" + exercise + "”"));
        if (index !== -1) {
          current = { exercise: topic.exercise[index], answer: topic.answer[index], topic };
          break;
        }
      }
      continue;
    }
    const text = normalize(entry.text);
    turn++;
    if (current && isAnswer(text, current)) pending.delete(current.topic);
    current = undefined;
    for (const topic of practice) {
      if (topic.error.test(text)) pending.set(topic, turn);
      if (topic.solved.test(text)) pending.delete(topic);
    }
  }
  if (current && !review && !practiceRequest) {
    if (isAnswer(message, current)) return "Isso! “" + current.exercise.replace("___", current.answer) + "” Agora crie uma frase sua.";
    if (/^(?:am|is|are|was|were|have|has|had|agree|agrees|am agree|hunger|hungry|go|goed|gone|went|since|for|nao sei|dica)$/.test(message)) {
      return current.topic.hint + " Tente de novo. “" + current.exercise + "”";
    }
  }
  if (!review && !practiceRequest) return;
  for (const [topic, when] of pending) {
    if (review || turn - when >= 2) {
      const english = /^(?:review|what|let's)\b/.test(message);
      return practicePrompt(topic, level, english);
    }
  }
  if (review) return message.startsWith("what") || message.startsWith("review")
    ? "I don't see a recent mistake to review. Send me a sentence to practice."
    : "Ainda não encontrei um ponto em aberto para esta revisão. Mande uma frase sua em inglês para a gente treinar.";
  const next = practice.find((topic) => !pending.has(topic) &&
    !history.some((entry) => entry.from === "catty" && entry.text.includes(topic.exercise[level])));
  if (next) return practicePrompt(next, level, message.startsWith("let's"));
}

function isAnswer(text: string, current: { exercise: string; answer: string }) {
  return text === normalize(current.answer) || text === normalize(current.exercise.replace("___", current.answer));
}

export {
  normalize as normalizeStudyText,
  levelBand as studyLevelBand,
  practice as studyTopics,
  practicePrompt as studyExercisePrompt,
  isAnswer as isStudyAnswer,
};

export function getCattyStudyReply(text: string, history: CattyMessage[], studentLevel?: string) {
  const message = normalize(text);
  const level = levelBand(studentLevel);
  const recent = history.slice(-CATTY_STUDY_HISTORY_LIMIT);
  const reset = recent.findLastIndex((item) => item.from === "user" &&
    /^(?:mudar de assunto|vamos mudar de assunto|outro assunto|outro tema|new topic|start over|esquece|recomecar)$/.test(normalize(item.text)));
  const window = recent.slice(reset + 1);
  const turns = window.filter((item) => item.from === "user").map((item) => normalize(item.text));
  const previous = turns.at(-1);
  if (previous && practice.some((topic) => topic.error.test(previous) && topic.solved.test(message))) {
    return "That works! 😺 Agora tente criar outro exemplo com a mesma estrutura.";
  }
  return falseFriendReply(message) ?? orderReply(message, turns, level) ?? reviewReply(message, window, level);
}
