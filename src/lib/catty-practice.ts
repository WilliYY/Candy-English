import type { CattyMessage } from "./catty";
import { getPracticeSceneReply } from "./catty-practice-scenes";
import {
  getCattyStudyReply, isStudyAnswer, normalizeStudyText, studyExercisePrompt, studyLevelBand, studyTopics,
} from "./catty-study";

export type CattyPracticeProgress = {
  topic: string;
  attempts: number;
  correct: number;
  streak: number;
  nextReviewAt: Date;
  lastPracticedAt: Date;
};

export const CATTY_PRACTICE_TOPICS = studyTopics.map(({ id, label }) => ({ id, label }));

type Topic = typeof studyTopics[number];
type PracticeInput = {
  text: string;
  history: CattyMessage[];
  studentLevel?: string;
  progress: CattyPracticeProgress[];
  now: Date;
};
type PracticeTurn = { reply?: string; update?: CattyPracticeProgress };

const day = 86_400_000;
const dates = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

function weeklyTopic(now: Date) {
  const [date, month, year] = dates.format(now).split("/").map(Number);
  // 5 January 1970 was a Monday. Rotate at midnight in the school's time zone.
  const week = Math.floor((Date.UTC(year, month - 1, date) - Date.UTC(1970, 0, 5)) / (7 * day));
  return studyTopics[week % studyTopics.length];
}

export function getCattyPracticeReport(progress: CattyPracticeProgress[], now: Date) {
  // Project explicit fields only. Prisma rows can also contain account identifiers.
  const topics = studyTopics.flatMap(({ id, label }) => {
    const row = progress.find(({ topic }) => topic === id);
    if (!row) return [];
    const { topic, attempts, correct, streak, nextReviewAt, lastPracticedAt } = row;
    return [{ topic, attempts, correct, streak, nextReviewAt, lastPracticedAt, label, due: nextReviewAt <= now }];
  }).sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
  return {
    attempts: topics.reduce((n, t) => n + t.attempts, 0),
    correct: topics.reduce((n, t) => n + t.correct, 0),
    due: topics.filter((t) => t.due).length,
    topics,
  };
}

function score(topic: Topic, right: boolean, { progress, now }: PracticeInput): CattyPracticeProgress {
  const previous = progress.find((p) => p.topic === topic.id);
  // Early practice counts, but cannot skip the 1 / 7 / 21 day intervals.
  const early = previous && previous.nextReviewAt > now;
  const streak = right ? (previous?.streak ?? 0) + (early ? 0 : 1) : 0;
  const interval = streak === 1 ? 1 : streak === 2 ? 7 : 21;
  return {
    topic: topic.id,
    attempts: (previous?.attempts ?? 0) + 1,
    correct: (previous?.correct ?? 0) + Number(right),
    streak,
    nextReviewAt: !right ? now : early ? previous.nextReviewAt : new Date(now.getTime() + interval * day),
    lastPracticedAt: now,
  };
}

function exercise(topic: Topic, level: number, english: boolean, progress: CattyPracticeProgress[]) {
  const row = progress.find((p) => p.topic === topic.id);
  const change = !row ? 0 : row.streak >= 2 ? 1 : row.streak === 0 && row.attempts - row.correct >= 2 ? -1 : 0;
  return studyExercisePrompt(topic, Math.max(0, Math.min(2, level + change)), english);
}

function checkExercise(message: string, previous: string, input: PracticeInput): PracticeTurn | undefined {
  for (const topic of studyTopics) {
    const index = topic.exercise.findIndex((prompt) => previous.includes("“" + prompt + "”"));
    if (index === -1) continue;
    const exercise = topic.exercise[index];
    const answer = topic.answer[index];
    const english = previous.includes("Fill in the blank.");
    if (isStudyAnswer(message, { exercise, answer })) {
      const update = score(topic, true, input);
      const date = dates.format(update.nextReviewAt);
      const solved = "“" + exercise.replace("___", answer) + "”";
      const reply = english
        ? "Nice work! " + solved + " Now make your own sentence. Next review on " + date + "."
        : "Isso! " + solved + " Agora crie uma frase sua. Próxima revisão em " + date + ".";
      return { reply, update };
    }
    const hint = /^(?:dica|ajuda|nao sei|help|hint|i don't know)$/.test(message);
    const attempt = /^(?:am|is|are|was|were|be|have|has|had|agree|agrees|am agree|hunger|hungry|go|goed|gone|went|since|for|do|does|did|play|plays|played|playing)$/.test(message);
    if (hint || attempt) {
      const reply = (english ? topic.englishHint : topic.hint) + " " + studyExercisePrompt(topic, index, english);
      return hint ? { reply } : { reply, update: score(topic, false, input) };
    }
  }
}

// Called after authentication, safety and homework checks. Only fixed exercises
// in the server-side conversation can grade the next short answer.
export function getCattyPracticeTurn(input: PracticeInput): PracticeTurn {
  const { text, history, progress, studentLevel, now } = input;
  const message = normalizeStudyText(text);
  const level = studyLevelBand(studentLevel);
  const last = history.at(-1);
  const previous = last?.from === "catty" ? last.text : "";
  const english = /^(?:my |show |review|what |weekly|let's|practice)/.test(message);
  const report = getCattyPracticeReport(progress, now);
  if (/^(?:meu progresso|ver progresso|como estou indo|my progress|show my progress)$/.test(message)) {
    if (!report.attempts) return { reply: english
      ? "Let's get started! Type “weekly challenge” to practice."
      : "Vamos começar? Digite “desafio da semana” para praticar." };
    const count = report.correct + "/" + report.attempts;
    const due = report.topics.filter((t) => t.due).map((t) => english ? t.topic : t.label).join(", ");
    const date = dates.format(report.topics[0].nextReviewAt);
    return { reply: english
      ? count + " correct. " + (due ? "Ready to review: " + due + ". Type “review”." : "Next review on " + date + ".")
      : count + " acertos. " + (due ? "Hora de revisar " + due + ". Digite “revisar”." : "Próxima revisão em " + date + ".") };
  }
  if (/^(?:desafio (?:da semana|semanal)|weekly challenge)$/.test(message)) {
    const title = english ? "Weekly challenge 😺 " : "Desafio da semana 😺 ";
    return { reply: title + exercise(weeklyTopic(now), level, english, progress) };
  }
  const review = /^(?:(?:vamos |quero )?(?:revisar|treinar)(?: meus erros)?|revisao|outra revisao|review(?: my mistakes)?|what did i get wrong)$/.test(message);
  const practice = /^(?:vamos praticar|quero praticar|mais um exercicio|let's practice|practice)$/.test(message);
  if ((review || practice) && report.due) {
    const topic = studyTopics.find((t) => t.id === report.topics[0].topic)!;
    return { reply: exercise(topic, level, english, progress) };
  }
  if (review && report.topics.length) {
    const date = dates.format(report.topics[0].nextReviewAt);
    return { reply: english ? "You're all caught up! Next review on " + date + ". Try “weekly challenge”."
      : "Você está em dia! Próxima revisão em " + date + ". Que tal o “desafio da semana”?" };
  }
  if (review && !report.topics.length) return { reply: getCattyStudyReply(english ? "Review my mistakes" : "Revisar", history, studentLevel) };
  if (practice && (english || progress.length)) {
    const topic = studyTopics.find((t) => !report.topics.some((r) => r.topic === t.id))
      ?? studyTopics.find((t) => t.id === report.topics[0].topic)!;
    return { reply: exercise(topic, level, english, progress) };
  }
  const scene = getPracticeSceneReply(message, previous, level);
  if (scene) return { reply: scene };
  const graded = checkExercise(message, previous, input);
  if (graded) return graded;

  const reply = getCattyStudyReply(text, history, studentLevel);
  const mistake = studyTopics.find((topic) => topic.error.test(message));
  if (mistake) {
    const hint = mistake.id === "do-does" || mistake.id === "past-simple" ? mistake.hint : undefined;
    return { reply: reply ?? hint, update: score(mistake, false, input) };
  }
  const prior = history.at(-2);
  if (previous && prior?.from === "user") {
    const fixed = studyTopics.find((t) => t.error.test(normalizeStudyText(prior.text)) && t.solved.test(message));
    if (fixed) return { reply, update: score(fixed, true, input) };
  }
  return { reply };
}
