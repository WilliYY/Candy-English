export const speakingTurns = [
  { question: "What would you like to drink?", line: "Could I have some water, please?", meaning: "Pode me trazer água, por favor?", tip: "Ligue could e I como uma só parte. Faça uma pausa curta antes de please." },
  { question: "Where are you flying today?", line: "I'm flying to New York.", meaning: "Vou de avião para Nova York.", tip: "Em flying, mantenha o som final de ng, sem acrescentar uma vogal." },
  { question: "How can I help you?", line: "I'd like to check in.", meaning: "Quero fazer o check-in.", tip: "Diga check in em sequência, ligando o k à vogal seguinte." },
  { question: "What do you do well?", line: "I work well with people.", meaning: "Trabalho bem com pessoas.", tip: "Em work e well, arredonde os lábios no w. Evite começar com som de v." },
  { question: "How about Saturday?", line: "Saturday sounds great!", meaning: "Sábado parece ótimo!", tip: "Dê mais força à primeira sílaba de Saturday e termine great sem acrescentar i." },
  { question: "What did you do yesterday?", line: "I played soccer with my friends.", meaning: "Joguei futebol com meus amigos.", tip: "Em played o final soa como d. Tente manter apenas uma sílaba." },
] as const;

function words(text: string) {
  return text.toLowerCase().replace(/’/g, "'").replace(/\bi'm\b/g, "i am").replace(/\bi'd\b/g, "i would")
    .match(/[a-z]+/g) ?? [];
}

// Compare the spoken words, not the accent. Discard transcripts immediately.
export function speakingFeedback(line: string, transcript: string) {
  const target = words(line);
  const heard = words(transcript.slice(0, 300));
  if (!heard.length) return "Não consegui reconhecer a fala. Tente mais perto do microfone.";
  const diff = target.findIndex((word, index) => word !== heard[index]);
  if (diff < 0 && target.length === heard.length) return "Reconheci a frase inteira! Tente mais uma vez em velocidade natural.";
  if (diff < 0) return "Reconheci a frase e alguns sons extras. Tente fazer uma pausa ao terminar.";
  const phrase = target.slice(Math.max(diff - 1, 0), diff + 2).join(" ");
  return "Vamos repetir “" + phrase + "” devagar? O reconhecimento pode errar, mesmo com uma boa pronúncia.";
}
