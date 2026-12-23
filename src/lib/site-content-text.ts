// Only built-in legacy copy is corrected; custom content stays unchanged.
const correctedSiteText = [
  "Fale com a Candy English pelo email candyenglishbr@gmail.com ou pelo WhatsApp para tirar dúvidas e organizar o melhor caminho de estudo.",
  "Começar conversa",
  "Aulas personalizadas com materiais, vocabulário, homework online e devolutivas em um AVA próprio para acompanhar cada passo.",
  "Fale inglês com aulas personalizadas e no seu estilo!",
  "A metodologia prioriza uso real do inglês, revisão inteligente e acompanhamento para o aluno saber onde está e qual é o próximo passo.",
  "Aula, prática e feedback no mesmo caminho.",
  "Esta página prepara a apresentação comercial da Candy English sem criar pagamento nesta fase. O foco agora é clareza para o aluno interessado.",
  "A Candy English combina aulas personalizadas para o objetivo, ritmo e rotina de cada aluno com um AVA próprio que organiza materiais, vocabulário, homework e feedback para o estudo continuar depois da aula.",
  "Inglês personalizado, com foco no aluno e apoio entre aulas.",
  "Vamos montar seu plano de inglês.",
  "Aulas personalizadas com materiais, vocabulário, homework online e feedback em um AVA próprio.",
  "A metodologia combina aula personalizada, prática entre encontros e feedback registrado.",
  "Um método feito para transformar aula em continuidade.",
  "Planos para rotina individual, reforço e acompanhamento com feedback.",
  "A Candy English combina aulas personalizadas para o objetivo, ritmo e rotina de cada aluno com um AVA próprio que organiza materiais, vocabulário, homework e feedback.",
];

const legacySiteText = new Map(
  correctedSiteText.map((value) => [value.normalize("NFD").replace(/\p{M}/gu, ""), value]),
);

export function normalizeSitePageText(value: string): string {
  return legacySiteText.get(value) ?? value;
}
