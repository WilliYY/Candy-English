import { studyLevelBand } from "./catty-study";

export const teachingLevels = [
  { id: "basic", label: "A1–A2 · Básico" },
  { id: "intermediate", label: "B1–B2 · Intermediário" },
  { id: "advanced", label: "C1–C2 · Avançado" },
] as const;

type Band = (typeof teachingLevels)[number]["id"];

export function teachingBand(level: string | null): Band {
  return teachingLevels[studyLevelBand(level ?? undefined)].id;
}

type Item = [sentence: string, answer: string, distractor: string];
type Lesson = {
  cue: string;
  focus: string;
  activity: string;
  prompt: string;
  items: Item[];
};

// Each set pairs a correct answer with a specific misconception. No student text is used.
const lessons: Record<string, Lesson> = {
  agree: {
    cue: "agree",
    focus: "Use agree como verbo. Acrescente -s na terceira pessoa do singular.",
    activity: "Apresente duas ideias para o passeio da turma. Peça que cada dupla diga se concorda e por quê.",
    prompt: "Give an opinion and say whether a friend agrees with you.",
    items: [
      ["I ___ with you.", "agree", "am agree"],
      ["My sister ___ with the plan.", "agrees", "is agree"],
      ["We don't ___ about the date.", "agree", "agrees"],
      ["Does Ben ___ with us?", "agree", "agrees"],
      ["Everyone here ___ that we need a break.", "agrees", "agree"],
      ["Mia and Jo ___ on the rules.", "agree", "are agree"],
    ],
  },
  hungry: {
    cue: "hungry / hunger",
    focus: "Hungry descreve uma pessoa. Hunger é o substantivo.",
    activity: "Desenhe uma situação antes do almoço. Cada dupla descreve o que uma pessoa sente e sugere um lanche.",
    prompt: "Tell a friend how you feel before lunch and suggest a snack.",
    items: [
      ["I'm ___ after practice.", "hungry", "hunger"],
      ["The children are ___ now.", "hungry", "hunger"],
      ["The soup helped ease my ___.", "hunger", "hungry"],
      ["Are you still ___?", "hungry", "hunger"],
      ["My ___ went away after breakfast.", "hunger", "hungry"],
      ["We felt ___ on the way home.", "hungry", "hunger"],
    ],
  },
  age: {
    cue: "be",
    focus: "Em inglês, use o verbo be para indicar idade. Escolha a forma pelo sujeito e pelo tempo.",
    activity: "Crie fichas de personagens com idades fictícias. Em duplas, alternem entre perguntar a idade de hoje e a de um ano atrás.",
    prompt: "Invent two characters and compare their ages now and last year.",
    items: [
      ["Today I ___ eleven years old.", "am", "have"],
      ["The twins ___ eight now.", "are", "have"],
      ["How old ___ she today?", "is", "has"],
      ["Last year he ___ nine years old.", "was", "had"],
      ["How old ___ they last summer?", "were", "was"],
      ["Our puppy ___ two years old now.", "is", "has"],
    ],
  },
  "past-go": {
    cue: "go",
    focus: "Use went em afirmações no passado e go depois de did ou didn't.",
    activity: "Mostre um mapa simples. Um aluno conta um passeio fictício de ontem e o colega pergunta aonde ele foi.",
    prompt: "Describe a trip, then ask a friend where they went.",
    items: [
      ["Yesterday I ___ to the park.", "went", "goed"],
      ["Did you ___ by bus?", "go", "went"],
      ["We didn't ___ to the beach.", "go", "went"],
      ["Last night she ___ home early.", "went", "goes"],
      ["Where did they ___ last Sunday?", "go", "went"],
      ["They ___ to a concert last month.", "went", "gone"],
    ],
  },
  "since-for": {
    cue: "since / for",
    focus: "Since marca o início. For indica a duração.",
    activity: "Trace uma linha do tempo com datas e durações. Uma dupla descreve a mesma situação com since e depois com for.",
    prompt: "Explain how long a club has existed and when it started.",
    items: [
      ["I've studied here ___ three months.", "for", "since"],
      ["She's lived here ___ May.", "since", "for"],
      ["We've been friends ___ we were six.", "since", "for"],
      ["It's been raining ___ an hour.", "for", "since"],
      ["They've played together ___ 2020.", "since", "for"],
      ["I've had this bike ___ a long time.", "for", "since"],
    ],
  },
  "do-does": {
    cue: "do / does",
    focus: "Use does com he, she e it. Depois do auxiliar, mantenha o verbo principal na forma base.",
    activity: "Organize uma entrevista sobre hobbies. Cada dupla faz uma pergunta ao colega e outra sobre um personagem.",
    prompt: "Ask about a friend's hobbies and a character's routine.",
    items: [
      ["___ you like music?", "Do", "Does"],
      ["___ he play soccer?", "Does", "Do"],
      ["What ___ your friends read?", "do", "does"],
      ["Where ___ she work?", "does", "do"],
      ["___ the bus stop here?", "Does", "Do"],
      ["When ___ we start?", "do", "does"],
    ],
  },
  "past-simple": {
    cue: "use watch, win, eat, see, play ou buy no passado simples",
    focus: "Use o passado para eventos concluídos. Em perguntas e negativas com did, use o verbo na forma base.",
    activity: "Mostre três cenas de ontem. Cada dupla narra o que aconteceu, nega um detalhe e faz uma pergunta.",
    prompt: "Tell a short story about yesterday and ask what happened next.",
    items: [
      ["We ___ a movie last night.", "watched", "watch"],
      ["Did she ___ the game?", "win", "won"],
      ["He didn't ___ the cake.", "eat", "ate"],
      ["I ___ a rainbow yesterday.", "saw", "see"],
      ["They ___ tennis last Saturday.", "played", "play"],
      ["What did you ___ yesterday?", "buy", "bought"],
    ],
  },
};

const formats = ["um diálogo", "uma história em quadrinhos", "um pequeno roteiro de áudio", "uma troca de bilhetes"];

export function createTeacherMaterial(topic: string, band: Band, variant: number, now: Date) {
  const lesson = Object.hasOwn(lessons, topic) ? lessons[topic] : undefined;
  if (!lesson) throw new Error("UNKNOWN_PRACTICE_TOPIC");
  const day = now.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const week = Math.floor((Date.parse(day) - Date.UTC(1970, 0, 5)) / 604_800_000);
  const start = (week + variant) % lesson.items.length;
  const questions = [0, 1, 2].map((offset) => {
    const [sentence, answer, distractor] = lesson.items[(start + offset) % lesson.items.length];
    const solution = sentence.replace("___", answer);
    if (band === "advanced") return { prompt: sentence.replace("___", distractor), solution };
    const options = (start + offset) % 2 === 0 ? [answer, distractor] : [distractor, answer];
    return {
      prompt: band === "basic" ? sentence + " (" + options.join(" / ") + ")" : sentence,
      solution,
    };
  });
  const instructions = {
    basic: "Escolha a opção correta e leia a frase completa.",
    intermediate: "Complete as lacunas e crie uma frase parecida. Pista — " + lesson.cue + ".",
    advanced: "Reescreva as frases, explique cada correção em inglês e defenda uma segunda formulação natural.",
  };
  const length = { basic: "3 frases curtas", intermediate: "5 frases conectadas", advanced: "8 frases em dois registros de linguagem" };
  return {
    activity: lesson.activity,
    focus: lesson.focus,
    instructions: instructions[band],
    questions,
    challenge: "Crie " + formats[week % formats.length] + " com " + length[band] + ". " + lesson.prompt,
  };
}
