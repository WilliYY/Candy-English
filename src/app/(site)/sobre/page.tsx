import type { Metadata } from "next";
import { BookOpen, HeartHandshake, ShieldCheck, Sparkles } from "lucide-react";
import { InstitutionalPage } from "@/components/site/institutional-page";
import { getSitePageContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Sobre",
};

export const dynamic = "force-dynamic";

export default async function SobrePage() {
  const content = await getSitePageContent("sobre");

  return (
    <InstitutionalPage
      eyebrow="Sobre"
      title={content.title}
      description={content.description}
      ctaLabel={content.ctaLabel}
      sections={[
        {
          title: "Foco no aluno",
          text: "Cada aula parte do nível, objetivo, rotina e dificuldade real do aluno. O caminho de estudo se adapta à pessoa, não o contrário.",
          icon: HeartHandshake,
        },
        {
          title: "Aula personalizada",
          text: "Conversação, vocabulário, gramática e prática entram na medida certa para o que o aluno precisa agora, com ritmo humano e metas possíveis.",
          icon: BookOpen,
        },
        {
          title: "AVA para estudar melhor",
          text: "Aulas, materiais, vocabulário, homework e feedback ficam organizados no AVA, para revisar com clareza sem perder conteúdo em mensagens soltas.",
          icon: ShieldCheck,
        },
        {
          title: "Continuidade entre aulas",
          text: "Depois de cada encontro, o aluno sabe o que revisar, o que praticar e qual é o próximo passo para evoluir com mais segurança.",
          icon: Sparkles,
        },
      ]}
    />
  );
}
