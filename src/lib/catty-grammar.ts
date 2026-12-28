import { normalizeStudyText, studyLevelBand } from "./catty-study";

type Lesson = {
  match: RegExp;
  pt: string;
  en: string;
  examples: [string, string];
  practice: [string, string, string]; // gap, answer, distractor
};

const lessons: Lesson[] = [
  {
    match: /\b(?:present perfect|presente perfeito)\b/,
    pt: "Use o present perfect (have/has + particípio) para ligar o passado ao presente. Para dizer quando algo aconteceu e terminou, use o simple past.",
    en: "Use have/has + past participle to connect a past event to the present. Use the simple past with a finished time like yesterday.",
    examples: ["I've lost my keys. I can't get in. / I lost my keys yesterday.", "She has visited London twice. / She visited London in May."],
    practice: ["I ___ never seen snow.", "have", "has"],
  },
  {
    match: /\b(?:present continuous|present progressive|presente continuo|gerundio)\b/,
    pt: "Para uma ação em andamento, use am, is ou are + verbo com -ing. Compare o que acontece agora com um hábito.",
    en: "Use am, is or are + a verb ending in -ing for an action in progress. Compare it with a habit.",
    examples: ["I'm reading now. / I read every day.", "She's running now. / She runs on Fridays."],
    practice: ["We ___ studying now.", "are", "is"],
  },
  {
    match: /\b(?:to be|am is are|is (?:ou|vs|or|e|and) are|ser e estar)\b/,
    pt: "To be pode significar ser ou estar. Use I am, he/she/it is e you/we/they are.",
    en: "Use I am, he/she/it is and you/we/they are to describe people, feelings or places.",
    examples: ["I am a student. (Sou estudante.) / She is happy. (Ela está feliz.)", "We are friends. / They are at school."],
    practice: ["My friends ___ here.", "are", "is"],
  },
  {
    match: /\b(?:do (?:e |ou |and |or |vs )?does|does (?:e |ou |and |or |vs )?do|don't (?:e |ou |and |or |vs )?doesn't|(?:uso|usar|use|auxiliar|explain|explica|explique) (?:o )?(?:do|does))$/,
    pt: "Na pergunta, use do com I/you/we/they e does com he/she/it. Depois de does, deixe o verbo sem o s.",
    en: "Use do with I/you/we/they and does with he/she/it. The main verb stays in its base form.",
    examples: ["Do you like pizza? / Does she like pizza?", "I don't play tennis. / He doesn't play tennis."],
    practice: ["___ your sister like music?", "does", "do"],
  },
  {
    match: /\b(?:simple past|past simple|passado simples)\b|\b(?:did|didn't)$/,
    pt: "No passado simples, verbos regulares recebem -ed. Alguns mudam, como go → went. Com did ou didn't, volte ao verbo básico.",
    en: "Use the simple past for finished events. Regular verbs take -ed. Some change, like go → went. Use the base verb after did or didn't.",
    examples: ["I went home. / Did you go home?", "She played yesterday. / She didn't play today."],
    practice: ["Did they ___ home?", "go", "went"],
  },
  {
    match: /\b(?:was (?:e |ou |vs |or |and )?were|were (?:e |ou |vs |or |and )?was|passado (?:do |de )?(?:verbo )?to be)\b/,
    pt: "No passado de to be, use was com I/he/she/it e were com you/we/they.",
    en: "In the past, use was with I/he/she/it and were with you/we/they.",
    examples: ["I was tired. / We were tired.", "Was he there? / Were they there?"],
    practice: ["You ___ at home yesterday.", "were", "was"],
  },
  {
    match: /\b(?:simple present|present simple|presente simples|terceira pessoa|third person)\b/,
    pt: "Para hábitos, use o presente simples. Com he, she e it, o verbo costuma ganhar -s ou -es na afirmativa.",
    en: "Use the simple present for habits. With he, she and it, usually add -s or -es in positive sentences.",
    examples: ["I play on Fridays. / She plays on Fridays.", "We watch movies. / He watches movies."],
    practice: ["My brother ___ the guitar.", "plays", "play"],
  },
  {
    match: /\b(?:have (?:e |ou |and |or |vs )?has|has (?:e |ou |and |or |vs )?have)\b/,
    pt: "Use have com I/you/we/they e has com he/she/it. Em perguntas com does, use have.",
    en: "Use have with I/you/we/they and has with he/she/it. After does, use have.",
    examples: ["I have a dog. / She has a dog.", "He has a bike. / Does he have a bike?"],
    practice: ["Lucas ___ a new book.", "has", "have"],
  },
  {
    match: /\b(?:much (?:e |ou |or |and |vs )?many|many (?:e |ou |or |and |vs )?much|countable|incontaveis|contaveis)\b/,
    pt: "Many acompanha coisas que contamos no plural. Much acompanha quantidades sem unidades individuais, como água.",
    en: "Use many with plural countable nouns. Use much with uncountable nouns like water.",
    examples: ["How many apples? / How much water?", "How many bottles? / How much juice?"],
    practice: ["How ___ books do you have?", "many", "much"],
  },
  {
    match: /\b(?:articles|artigos|a (?:e |ou |and |or |vs )?an)\b/,
    pt: "Use a antes de som de consoante e an antes de som de vogal. The aponta para algo específico.",
    en: "Use a before a consonant sound and an before a vowel sound. Use the for something specific.",
    examples: ["a book / an apple / the book on my desk", "a university / an hour"],
    practice: ["I have ___ orange.", "an", "a"],
  },
  {
    match: /\b(?:going to|futuro|future)\b|\bwill$/,
    pt: "Going to é comum para planos já feitos. Will é comum para decisões na hora e ofertas de ajuda.",
    en: "Going to is common for plans you already have. Will is common for quick decisions and offers.",
    examples: ["I'm going to travel in July. / I'll help you!", "We're going to cook tonight. / I'll wash the dishes."],
    practice: ["I ___ going to cook.", "am", "will"],
  },
  {
    match: /\b(?:first conditional|primeir[ao] condicional|condicional 1)\b/,
    pt: "Para uma condição real no futuro, use if + presente e, no resultado, will + verbo.",
    en: "For a real future possibility, use if + present, then will + base verb for the result.",
    examples: ["If it rains, I'll stay home.", "If I see her, I'll tell her."],
    practice: ["If she ___, I'll call you.", "comes", "will come"],
  },
  {
    match: /\b(?:can (?:e |ou |or |and |vs )?could|modais|modal verbs)\b/,
    pt: "Can expressa capacidade ou um pedido. Could deixa o pedido mais delicado e também pode indicar capacidade no passado.",
    en: "Can expresses ability or a request. Could makes requests more polite and can describe past ability.",
    examples: ["I can swim. / Could you help me?", "I could read at five. / Can I sit here?"],
    practice: ["She can ___ well.", "swim", "swims"],
  },
  {
    match: /\b(?:preposicoes|prepositions|in (?:e |ou |or |and |vs )?on|on (?:e |ou |or |and |vs )?at)\b/,
    pt: "Para tempo, use in com meses e anos, on com dias e datas, at com horários.",
    en: "For time, use in with months or years, on with days or dates and at with clock times.",
    examples: ["in July / on Monday / at eight", "My class is on Friday at six."],
    practice: ["Let's meet ___ Tuesday.", "on", "at"],
  },
  {
    match: /\b(?:than (?:e |ou |or |and |vs )?then|then (?:e |ou |or |and |vs )?than|comparativos?|comparatives?)\b/,
    pt: "Use than para comparar. Then mostra o que acontece depois.",
    en: "Use than for a comparison and then for the next step.",
    examples: ["I'm taller than my brother. / We ate, then we left.", "It's colder than yesterday. / First read, then write."],
    practice: ["She is faster ___ me.", "than", "then"],
  },
];

export function englishRequest(message: string) {
  return /^(?:what|when|which|why|where|how|is|are|can|could|would|please|explain|tell|show|give|make|teach|in english|another|one more|difference|i|let's|practice|quiz me|and|negative|question|example|as a question)\b/.test(message);
}

function findLesson(text: string) {
  const q = normalizeStudyText(text).replace(/[“”"]/g, "").replace(/[/]/g, " ").replace(/\s+/g, " ");
  if (q.length > 170 || !/^(?:me |pode |voce |por favor |queria |quero |nao entendi |tenho duvida |como |quando |qual |o que |o (?:verbo|uso) |explic|ensina|fala sobre |para que |pra que |regra |gramatica |what |when |how |why |can you |could you |please |explain |tell me |teach me |help me |what's |difference |aula |mostr)/.test(q) &&
      !lessons.some(({ match }) => match.test(q) && q.match(match)?.[0] === q)) return;
  if (/\b(?:pronunci\w*|traduz\w*|translation|translate|meaning|significa|dizer|digo|escrev\w*|corrig\w*|correct|role play|simul\w*|make a sentence)\b/.test(q)) return;
  // Only interpret auxiliary pairs when asked about them, not in arbitrary English questions.
  const topic = q.replace(/^(?:how|why|when|what) (?:do|does|did|will) (?:i|we|you|she|he|they|it) /, "");
  if (/passado (?:do |de )?(?:verbo )?to be|past (?:tense )?of (?:the verb )?to be|to be (?:no passado|in the past)/.test(topic)) return lessons.find(l => l.match.test("was e were"));
  if (/first conditional|primeir[ao] condicional|condicional 1/.test(topic)) return lessons.find(l => l.match.test("first conditional"));
  return lessons.find(l => l.match.test(topic));
}

export function grammarLesson(text: string, studentLevel?: string, young = false) {
  const lesson = findLesson(text);
  if (!lesson) return;
  const english = englishRequest(normalizeStudyText(text));
  const advanced = !young && studyLevelBand(studentLevel) === 2;
  const challenge = english ? "Try another example with a different subject." : "Tente outro exemplo mudando o sujeito.";
  return [english ? lesson.en : lesson.pt, lesson.examples[0], advanced ? challenge : ""].filter(Boolean).join("\n");
}

export function grammarFollowUp(text: string, origin: string, young = false) {
  const lesson = findLesson(origin);
  if (!lesson) return;
  const q = normalizeStudyText(text);
  const english = englishRequest(q);
  if (/^(?:por que|porque|why|nao entendi|explica de novo|me explica melhor|can you explain|another example|one more example|mais um exemplo|outro exemplo|me da um exemplo|da um exemplo|exemplo)$/.test(q)) {
    return [english ? lesson.en : lesson.pt, lesson.examples[1]].join("\n");
  }
  if (/^(?:vamos praticar|quero praticar|quero treinar|me testa|um exercicio|praticar|let's practice|practice|quiz me)$/.test(q)) {
    const [gap, right, other] = lesson.practice;
    const choices = gap.length % 2 ? [other, right] : [right, other];
    return (english ? "Try this" : young ? "Vamos completar juntos" : "Complete") + " 🐾 “" + gap + "” (" + choices.join(" / ") + ")";
  }
}

export function checkLessonAnswer(text: string, last: string) {
  if (!/^(?:Try this|Complete|Vamos completar juntos) 🐾/.test(last)) return;
  const lesson = lessons.find(l => last.includes("“" + l.practice[0] + "”"));
  if (!lesson) return;
  const [gap, answer, other] = lesson.practice;
  const q = normalizeStudyText(text);
  const correct = gap.replace("___", answer);
  const english = last.startsWith("Try");
  if (q === answer || q === normalizeStudyText(correct)) return (english ? "That's it! " : "Isso! ") + "“" + correct + "”";
  if (q === other || q === normalizeStudyText(gap.replace("___", other)) || /^(?:dica|hint|help|nao sei|i don't know)$/.test(q)) {
    const again = last.split("\n")[0];
    return again + "\n" + (english ? lesson.en : lesson.pt);
  }
}
