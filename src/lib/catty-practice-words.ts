// Frequent Portuguese/English false friends. Both the meaning and the example
// come from this table. Quotes or extra words outside the exact request fall through.
const falseFriends = new Map<string, [string, string, string]>([
  ["actually", ["na verdade", "Actually, I prefer tea.", "currently"]],
  ["attend", ["comparecer ou frequentar", "I attend classes on Mondays.", "answer"]],
  ["assist", ["ajudar", "Can I assist you?", "watch"]],
  ["balcony", ["sacada", "There are flowers on the balcony.", "counter"]],
  ["college", ["faculdade", "She studies music in college.", "school"]],
  ["costume", ["fantasia ou figurino", "I made a robot costume.", "custom"]],
  ["data", ["dados", "We checked the data.", "date"]],
  ["eventually", ["por fim ou depois de algum tempo", "We eventually found the key.", "occasionally"]],
  ["exit", ["saída ou sair", "Where is the exit?", "success"]],
  ["fabric", ["tecido", "This fabric is soft.", "factory"]],
  ["habit", ["hábito", "Reading is a good habit.", "habitat"]],
  ["intend", ["pretender", "I intend to learn English.", "understand"]],
  ["journal", ["diário ou publicação especializada", "She keeps a journal.", "newspaper"]],
  ["large", ["grande", "We saw a large bird.", "wide"]],
  ["lecture", ["palestra ou aula expositiva", "We went to a science lecture.", "reading"]],
  ["library", ["biblioteca", "I borrowed a book from the library.", "bookstore"]],
  ["lunch", ["almoço", "What's for lunch?", "snack"]],
  ["mayor", ["prefeito ou prefeita", "The mayor opened a park.", "bigger"]],
  ["novel", ["romance de ficção", "I'm reading a mystery novel.", "soap opera"]],
  ["parents", ["pais", "My parents love music.", "relatives"]],
  ["pasta", ["macarrão ou massa", "Let's make pasta for dinner.", "folder"]],
  ["pretend", ["fingir ou fazer de conta", "Let's pretend we're astronauts.", "intend"]],
  ["pull", ["puxar", "Pull the handle.", "jump"]],
  ["push", ["empurrar", "Push the door.", "pull"]],
  ["realize", ["perceber ou se dar conta", "I didn't realize it was late.", "achieve"]],
  ["record", ["gravar ou registro", "Let's record a song.", "remember"]],
  ["sensible", ["sensato ou prudente", "That's a sensible choice.", "sensitive"]],
  ["support", ["apoiar ou dar suporte", "We support each other.", "put up with"]],
  ["tax", ["imposto", "Does the price include tax?", "fee"]],
]);

export function falseFriendReply(message: string) {
  const target = message.match(/^(?:(?:traduza|traduz|traduzir|como (?:traduzir|traduzo))(?: (?:para|em) portugues(?: do brasil)?)?|o que (?:significa|quer dizer)|qual (?:e )?(?:a traducao|o significado) de) (?:a palavra )?["'“]?([a-z]+)["'”]?(?: (?:em|para) portugues)?$/)?.[1];
  if (!target) return;
  const entry = falseFriends.get(target);
  if (!entry) return;
  const [meaning, example, contrast] = entry;
  return "“" + target + "” pode significar “" + meaning + "”. Exemplo: “" + example +
    "” Qual é a diferença entre “" + target + "” e “" + contrast + "”?";
}
