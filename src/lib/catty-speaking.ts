export const speakingTurns = [
  {
    id: "water", title: "No restaurante", question: "What would you like to drink?", questionMeaning: "O que você gostaria de beber?",
    line: "Could I have some water, please?", meaning: "Pode me trazer água, por favor?",
    tip: "Ligue could e I como uma só parte. Faça uma pausa curta antes de please.",
  },
  {
    id: "flight", title: "No aeroporto", question: "Where are you flying today?", questionMeaning: "Para onde você vai voar hoje?",
    line: "I'm flying to New York.", meaning: "Vou de avião para Nova York.",
    tip: "Em flying, mantenha o som final de ng, sem acrescentar uma vogal.",
  },
  {
    id: "hotel", title: "No hotel", question: "How can I help you?", questionMeaning: "Como posso ajudar?",
    line: "I'd like to check in.", meaning: "Quero fazer o check-in.",
    tip: "Diga check in em sequência, ligando o k à vogal seguinte.",
  },
  {
    id: "work", title: "Na entrevista", question: "What do you do well?", questionMeaning: "O que você faz bem?",
    line: "I work well with people.", meaning: "Trabalho bem com pessoas.",
    tip: "Em work e well, arredonde os lábios no w. Evite começar com som de v.",
  },
  {
    id: "weekend", title: "Combinando um passeio", question: "How about Saturday?", questionMeaning: "Que tal sábado?",
    line: "Saturday sounds great!", meaning: "Sábado parece ótimo!",
    tip: "Dê mais força à primeira sílaba de Saturday e termine great sem acrescentar i.",
  },
  {
    id: "soccer", title: "Depois do jogo", question: "What did you do yesterday?", questionMeaning: "O que você fez ontem?",
    line: "I played soccer with my friends.", meaning: "Joguei futebol com meus amigos.",
    tip: "Em played, o final soa como d. Tente manter apenas uma sílaba.",
  },
  {
    id: "breakfast", title: "No café da manhã", question: "What do you have for breakfast?", questionMeaning: "O que você come no café da manhã?",
    line: "I usually have toast and eggs.", meaning: "Geralmente como torradas e ovos.",
    tip: "Junte toast and sem adicionar uma vogal depois do t. Escute como and fica curtinho.",
  },
  {
    id: "tickets", title: "No cinema", question: "How many tickets would you like?", questionMeaning: "Quantos ingressos você quer?",
    line: "Two tickets, please.", meaning: "Dois ingressos, por favor.",
    tip: "Em two, arredonde os lábios. Termine tickets com o som de ts, sem colocar uma vogal no fim.",
  },
  {
    id: "library", title: "Na biblioteca", question: "Which book do you want?", questionMeaning: "Qual livro você quer?",
    line: "I'd like the red one.", meaning: "Quero o vermelho.",
    tip: "Em red, comece com a língua um pouco para trás, sem vibrar. Ligue o d a one.",
  },
  {
    id: "directions", title: "Dando direções", question: "Where's the bank?", questionMeaning: "Onde fica o banco?",
    line: "It's across the street.", meaning: "Fica do outro lado da rua.",
    tip: "Em street, comece pelo som de s e passe direto para o t. Evite colocar um e no início.",
  },
  {
    id: "classroom", title: "Na sala de aula", question: "Do you have a question?", questionMeaning: "Você tem alguma dúvida?",
    line: "Could you say that again?", meaning: "Pode repetir, por favor?",
    tip: "Em that, toque a ponta da língua nos dentes da frente e use a voz. Depois ligue o t a again.",
  },
  {
    id: "shopping", title: "Na loja", question: "Can I help you find anything?", questionMeaning: "Posso ajudar a encontrar algo?",
    line: "I'm looking for a blue shirt.", meaning: "Estou procurando uma camisa azul.",
    tip: "Em shirt, faça o som de sh com os lábios um pouco arredondados. Termine no t.",
  },
] as const;

export function speakingIndex(id: unknown) {
  return Math.max(0, speakingTurns.findIndex(turn => turn.id === id));
}

const digits = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

function words(text: string, target: string) {
  const clean = text.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'");
  // Resolve ambiguous unpunctuated forms only when the lesson calls for them.
  const expanded = clean
    .replace(/\bi'm\b/g, "i am").replace(/\bi'd\b/g, "i would").replace(/\bit's\b/g, "it is")
    .replace(/\bim\b/g, /\bi['’]m\b/i.test(target) ? "i am" : "im")
    .replace(/\bid\b/g, /\bi['’]d\b/i.test(target) ? "i would" : "id")
    .replace(/\bits\b/g, /\bit['’]s\b/i.test(target) ? "it is" : "its")
    .replace(/\bcheckin\b/g, "check in");
  return (expanded.match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => !/^(?:um+|uh+|erm+)$/.test(word))
    .map(word => /^[0-9]$/.test(word) ? digits[Number(word)] : word);
}

type Feedback = {
  kind: "complete" | "empty" | "long" | "extra" | "missing" | "changed";
  message: string;
  focus?: string;
};

// Align the remaining words so a pause or a skipped word doesn't shift the rest of the sentence.
function firstEdit(target: string[], heard: string[]): "extra" | "missing" | "changed" {
  if (!target.length) return "extra";
  if (!heard.length) return "missing";
  const cost = Array.from({ length: target.length + 1 }, () => new Array<number>(heard.length + 1));
  for (let i = target.length; i >= 0; i--) {
    for (let j = heard.length; j >= 0; j--) {
      if (i === target.length) cost[i][j] = heard.length - j;
      else if (j === heard.length) cost[i][j] = target.length - i;
      else if (target[i] === heard[j]) cost[i][j] = cost[i + 1][j + 1];
      else cost[i][j] = 1 + Math.min(cost[i + 1][j], cost[i][j + 1], cost[i + 1][j + 1]);
    }
  }
  if (cost[0][0] === 1 + cost[1][1]) return "changed";
  return cost[0][0] === 1 + cost[0][1] ? "extra" : "missing";
}

// Only the fixed exercise can appear in feedback. Never expose or persist a transcript.
export function assessSpeaking(line: string, transcript: string): Feedback {
  if (transcript.length > 300) return { kind: "long", message: "Tente falar só a resposta da Catty, em uma frase curta." };
  const target = words(line, line);
  const heard = words(transcript, line);
  if (!heard.length) return { kind: "empty", message: "Não consegui reconhecer a fala. Tente mais perto do microfone." };
  let index = 0;
  while (index < target.length && target[index] === heard[index]) index++;
  if (index === target.length && index === heard.length) {
    return { kind: "complete", message: "Reconheci a frase inteira! Tente mais uma vez em velocidade natural." };
  }
  const kind = firstEdit(target.slice(index), heard.slice(index));
  const focus = target.slice(Math.max(0, Math.min(index, target.length - 1) - 1), index + 2)
    .map(word => word === "i" ? "I" : word).join(" ");
  const hint = kind === "extra" ? "Ouvi algo a mais." : kind === "missing" ? "Posso ter perdido uma palavra." : "Ouvi um som diferente.";
  return { kind, focus, message: hint + " Vamos repetir “" + focus + "” devagar?" };
}

export function speakingFeedback(line: string, transcript: string) {
  return assessSpeaking(line, transcript).message;
}

export function speakingError(error: string) {
  switch (error) {
    case "no-speech":
      return "Não ouvi a frase. Fale depois que aparecer “Gravando” e tente de novo.";
    case "not-allowed":
    case "NotAllowedError":
      return "Confira a permissão do microfone no navegador ou continue praticando com o exemplo.";
    case "audio-capture":
    case "NotFoundError":
    case "NotReadableError":
      return "O microfone está indisponível. Confira se ele está conectado e livre para uso.";
    default:
      return "A prática com microfone não está disponível no modo local. Ouça o exemplo e repita em voz alta.";
  }
}
