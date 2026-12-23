import { getPrisma } from "@/lib/prisma";
import { normalizeSitePageText } from "@/lib/site-content-text";

export const SITE_PAGE_DEFAULTS = {
  contato: {
    ctaLabel: "Enviar email",
    description:
      "Fale com a Candy English pelo email candyenglishbr@gmail.com ou pelo WhatsApp para tirar dúvidas e organizar o melhor caminho de estudo.",
    title: "Converse com a Candy English e encontre o melhor caminho.",
  },
  home: {
    ctaLabel: "Começar conversa",
    description:
      "Aulas personalizadas com materiais, vocabulário, homework online e devolutivas em um AVA próprio para acompanhar cada passo.",
    title: "Fale inglês com aulas personalizadas e no seu estilo!",
  },
  metodologia: {
    ctaLabel: "Falar com a Candy",
    description:
      "A metodologia prioriza uso real do inglês, revisão inteligente e acompanhamento para o aluno saber onde está e qual é o próximo passo.",
    title: "Aula, prática e feedback no mesmo caminho.",
  },
  planos: {
    ctaLabel: "Chamar no contato",
    description:
      "Esta página prepara a apresentação comercial da Candy English sem criar pagamento nesta fase. O foco agora é clareza para o aluno interessado.",
    title: "Planos pensados por rotina, objetivo e acompanhamento.",
  },
  sobre: {
    ctaLabel: "Falar com a Candy",
    description:
      "A Candy English combina aulas personalizadas para o objetivo, ritmo e rotina de cada aluno com um AVA próprio que organiza materiais, vocabulário, homework e feedback para o estudo continuar depois da aula.",
    title: "Inglês personalizado, com foco no aluno e apoio entre aulas.",
  },
} as const;

export type SitePageSlug = keyof typeof SITE_PAGE_DEFAULTS;

export async function getSitePageContent(slug: SitePageSlug) {
  const fallback = SITE_PAGE_DEFAULTS[slug];

  try {
    const prisma = getPrisma();
    const content = await prisma.sitePageContent.findUnique({
      where: { slug },
      select: {
        ctaLabel: true,
        description: true,
        title: true,
      },
    });

    return {
      ctaLabel: normalizeSitePageText(content?.ctaLabel ?? fallback.ctaLabel),
      description: normalizeSitePageText(content?.description ?? fallback.description),
      title: normalizeSitePageText(content?.title ?? fallback.title),
    };
  } catch {
    return fallback;
  }
}
