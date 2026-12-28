import {
  buildCommonEnglishCorrectionPlan, type CattyMessage, type CattyResponsePlan,
  type CattySessionContext,
} from "./catty";
import { checkLessonAnswer, englishRequest, grammarFollowUp, grammarLesson } from "./catty-grammar";
import { cattyWordTarget, getCattyLexiconReply, lookupCattyWord } from "./catty-lexicon";
import { speakingTurns } from "./catty-speaking";
import { CATTY_STUDY_HISTORY_LIMIT, normalizeStudyText } from "./catty-study";

const reset = /^(?:(?:vamos )?mudar de assunto|outro assunto|outro tema|new topic|start over|esquece|recomecar)$/;
const repeat = /^(?:por que|porque|why|nao entendi|explica de novo|me explica melhor|can you explain)$/;
const example = /^(?:mais um exemplo|outro exemplo|me da um exemplo|da um exemplo|exemplo|e um exemplo|example|give me an example|another example|one more example)$/;
const negative = /^(?:e )?(?:(?:como fica|como seria|como ficaria|coloca|transforma|passe)(?: a frase)? )?(?:(?:na |a |no |em |forma |frase )*)negativ[ao]$|^(?:and )?(?:make (?:it|that) negative|negative(?: form)?|what about the negative)$/;
const question = /^(?:e )?(?:(?:se (?:for|fosse)|como fica|como seria|como ficaria|transforma)(?: a frase)? )?(?:(?:na |em |uma |forma |de |a )*)(?:interrogativa|pergunta)$|^(?:and )?(?:make it a question|as a question|what about a question|interrogative)$/;
const pronounce = /^(?:e )?(?:como (?:se |eu )?(?:pronuncia|pronuncio|pronunciar|falo isso)|a pronuncia|pronuncia|how (?:do i|do you|can i) pronounce (?:it|that)|pronunciation)$/;
const plural = /^(?:e )?(?:no plural|qual (?:e )?o plural|plural|what about the plural|what's the plural)$/;
const filler = /^(?:ok|entendi|legal|obrigad[oa]|thanks|thank you|beleza)$/;
const lastIdea = /^(?:vamos praticar|quero praticar|quero treinar|me testa|um exercicio|praticar|let's practice|practice|quiz me)$/;
const restricted = /\b(?:homeworks?|assignment|gabarito|licao de casa|atividade avaliativa|dever de casa|resposta pronta|prova|enunciado)\b|_{2,}/;

function followUp(q: string) {
  return [example, negative, question, repeat, pronounce, plural, lastIdea].some(pattern => pattern.test(q));
}

// The handler supplies only the signed-in learner's server-side turns for this
// task. Never search across an unrelated question, an assignment or a reset.
function previousTopic(history: CattyMessage[]) {
  for (let i = history.length - 2; i >= 0; i -= 2) {
    const item = history[i];
    const answer = history[i + 1];
    if (item.from !== "user" || answer.from !== "catty") return;
    const q = normalizeStudyText(item.text);
    if (reset.test(q) || restricted.test(q)) return;
    if (filler.test(q) || followUp(q)) continue;
    return { text: item.text, answer: answer.text };
  }
}

const regular = ["like", "love", "play", "watch", "study", "work", "agree", "walk", "want", "need", "live", "visit", "listen", "help", "cook", "finish", "start", "talk"];
const bases = new Map<string, { base: string; past: boolean }>();
for (const [base, third, past] of [
  ...regular.map(v => [v, v === "study" ? "studies" : v.endsWith("ch") || v.endsWith("sh") ? v + "es" : v + "s",
    v === "study" ? "studied" : v + (v.endsWith("e") ? "d" : "ed")]),
  ["go", "goes", "went"], ["have", "has", "had"], ["eat", "eats", "ate"], ["do", "does", "did"],
  ["buy", "buys", "bought"], ["make", "makes", "made"], ["see", "sees", "saw"], ["take", "takes", "took"],
  ["come", "comes", "came"], ["drink", "drinks", "drank"], ["speak", "speaks", "spoke"], ["get", "gets", "got"],
]) {
  bases.set(base, { base, past: false });
  bases.set(third, { base, past: false });
  bases.set(past, { base, past: true });
}

function changeForm(sentence: string, ask: boolean, english: boolean) {
  const match = /^(I|You|We|They|He|She|It) ([a-z]+)( [a-zA-Z0-9 '’-]{1,95})?\.$/i.exec(sentence);
  if (!match) return;
  const [, subject, verb, tail = ""] = match;
  if (/\b(?:but|because|and|if|or|never|not|no|always|nothing|nobody)\b/i.test(tail)) return;
  const middle = subject === "I" ? "I" : subject.toLowerCase();
  const be = /^(?:am|are|is|was|were|can|will)$/.test(verb);
  const form = bases.get(verb);
  if (!be && !form) return;
  const aux = be ? verb : form?.past ? "did" : /^(?:he|she|it)$/i.test(subject) ? "does" : "do";
  const rest = (be ? "" : " " + form!.base) + tail;
  const not = aux === "can" ? "can't" : aux === "will" ? "won't" : be ? aux + " not" : aux + "n't";
  const phrase = ask ? aux[0].toUpperCase() + aux.slice(1) + " " + middle + rest + "?" : subject + " " + not + rest + ".";
  const tip = be
    ? ask ? (english ? "Put the verb before the subject." : "Coloque o verbo antes do sujeito.") :
      (english ? "Add not after the verb." : "Acrescente not depois do verbo.")
    : english ? "Use the base verb after the auxiliary." : "Com o auxiliar, o verbo principal fica na forma básica.";
  return "“" + phrase + "” " + tip;
}

const plurals = new Map(Object.entries({
  child: "children", person: "people", man: "men", woman: "women", tooth: "teeth", foot: "feet", mouse: "mice",
  fish: "fish", sheep: "sheep", potato: "potatoes", tomato: "tomatoes", leaf: "leaves", knife: "knives",
}));

function wordFollowUp(q: string, target: string, young: boolean) {
  const entry = lookupCattyWord(target);
  if (!entry) return;
  if (pronounce.test(q)) return getCattyLexiconReply((englishRequest(q) ? "How do I pronounce " : "Como pronuncio ") + target + "?");
  if (example.test(q)) return entry.example;
  if (repeat.test(q)) return entry.en + " = " + entry.pt + ". " + entry.example;
  if (plural.test(q)) {
    const word = entry.en.toLowerCase();
    // Restrict inflection to known count nouns. Never make up a plural for
    // a phrase, adjective or mass noun.
    if (!plurals.has(word) && !/^(?:dog|cat|teacher|student|class|house|school|window|book|pencil|chair|table|box|bus|car|apple|banana|sandwich|friend|sister|brother|day|boy|girl|family|city|baby|library|ticket|game|key|cup|bottle|shoe|flower|watch|bird|bicycle|ball|shirt|glass|story)$/.test(word)) return;
    const result = plurals.get(word) ?? ( /[^aeiou]y$/.test(word) ? word.slice(0, -1) + "ies" :
      /(?:ch|sh|[sxz])$/.test(word) ? word + "es" : word + "s");
    return "One " + word + " → two " + result + "." + (young ? " 🐾" : "");
  }
}

function speakingPractice(q: string) {
  const match = /^(?:(?:quero |vamos )?(?:treinar|praticar) (?:a )?(?:fala|pronuncia)|treino de pronuncia|pronuncia|(?:let's )?practice (?:speaking|pronunciation)|speaking practice)(?: (?:de |no |na |em |at |in |the )?(.+))?$/.exec(q);
  if (!match) return;
  const target = match[1]?.replace(/^the /, "");
  const turn = !target ? speakingTurns[0] : speakingTurns.find(t =>
    [t.id, normalizeStudyText(t.title).replace(/^(?:no|na) /, ""), normalizeStudyText(t.line)].includes(target));
  if (!turn) return;
  return englishRequest(q) || q.startsWith("speaking")
    ? "Pronunciation · " + turn.id + "\n" + turn.question + "\nTry “" + turn.line + "” Listen, then try it at your own pace."
    : "Pronúncia · " + turn.id + "\n“" + turn.line + "” " + turn.meaning + "\n" + turn.tip;
}

function ambiguityReply(q: string, last: string) {
  if (last.includes("bank") && last.includes("bench")) {
    if (/\b(?:praca|sentar|parque|assento|park|sit)\b/.test(q)) return "Use “bench”. Let's sit on that bench.";
    if (/\b(?:dinheiro|conta|financeiro|money|banco de dinheiro)\b/.test(q)) return "Use “bank”. There's a bank near my school.";
  }
  if (last.includes("mango") && last.includes("sleeve")) {
    if (/\b(?:fruta|fruit|comer)\b/.test(q)) return "Use “mango”. I like mangoes.";
    if (/\b(?:camisa|camiseta|roupa|shirt)\b/.test(q)) return "Use “sleeve”. My shirt has a short sleeve.";
  }
}

function dictionaryCard(text: string) {
  const word = lookupCattyWord(text);
  if (word) return { en: word.en, reply: word.en + " = " + word.pt + ". " + word.example };
}

export function getTutorReply(
  text: string, history: CattyMessage[], context: CattySessionContext, plan: CattyResponsePlan,
): string | undefined {
  if (plan.protectedTask || plan.intent === "advanced_word_meaning" ||
      plan.intent === "teacher_activity_creation" || plan.intent === "teacher_feedback") return;
  const q = normalizeStudyText(text);
  if (!q || restricted.test(q)) return;
  const recent = history.slice(-CATTY_STUDY_HISTORY_LIMIT);
  const last = recent.at(-1);
  const english = englishRequest(q);
  const young = context.youngLearner === true;
  if (reset.test(q)) return /^(?:new topic|start over)/.test(q)
    ? "Let's start fresh. What would you like to learn?" : "Vamos começar outro assunto. O que você quer aprender?";
  if (q === "dicionario" || q === "dictionary") return q === "dictionary"
    ? "Ask me “What does dog mean?” or “What's the difference between fun and funny?”"
    : "Qual palavra você quer aprender? Tente “Como se fala cachorro em inglês?” ou “Qual a diferença entre fun e funny?”.";
  if (q === "gramatica" || q === "grammar") return q === "grammar"
    ? "Pick a topic like “to be”, “do vs does” or “simple past”. Then ask for another example or say “quiz me”."
    : "Escolha um assunto, como “to be”, “do ou does” ou “simple past”. Depois peça outro exemplo ou diga “me testa”.";
  if (last?.from === "catty") {
    const next = checkLessonAnswer(text, last.text) ?? ambiguityReply(q, last.text);
    if (next) return next;
    if (followUp(q)) {
      const origin = previousTopic(recent);
      if (origin) {
        const correction = buildCommonEnglishCorrectionPlan(origin.text);
        // Only reuse a correction the tutor actually showed in this thread.
        if (correction && origin.answer.includes(correction.correctedSentence)) {
          if (negative.test(q) || question.test(q)) {
            const result = changeForm(correction.correctedSentence, question.test(q), english);
            if (result) return result;
          }
          if (repeat.test(q)) return (english ? correction.englishTip : correction.portugueseTip) + " “" + correction.correctedSentence + "”";
        }
        const card = dictionaryCard(origin.text);
        const word = card?.reply === origin.answer ? card.en : cattyWordTarget(origin.text);
        const continuation = (word && wordFollowUp(q, word, young)) || grammarFollowUp(text, origin.text, young);
        if (continuation) return continuation;
      }
    }
    if (last.text.startsWith("Qual palavra você quer aprender?") || last.text.startsWith("Ask me “What does dog mean?")) {
      const card = dictionaryCard(text);
      if (card) return card.reply;
    }
  }
  if (negative.test(q) || question.test(q)) return english
    ? "Which sentence should we change?" : "Qual frase você quer transformar? Mande a frase completa.";
  // Let the existing guided exercises keep their own progress and review schedule.
  if (plan.localStudy) return;
  return getCattyLexiconReply(text, context.studentLevel) ?? speakingPractice(q) ?? grammarLesson(text, context.studentLevel, young);
}
