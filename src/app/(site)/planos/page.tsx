import type { Metadata } from "next";
import {
  CalendarDays,
  GraduationCap,
  MessageCircle,
  Repeat2,
} from "lucide-react";
import { InstitutionalPage } from "@/components/site/institutional-page";
import { getSitePageContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Planos",
};

export const dynamic = "force-dynamic";

export default async function PlanosPage() {
  const content = await getSitePageContent("planos");

  return (
    <InstitutionalPage
      eyebrow="Planos"
      title={content.title}
      description={content.description}
      ctaLabel={content.ctaLabel}
      ctaHref="/contato"
      sections={[
        {
          title: "Aulas recorrentes",
          text: "Para alunos que precisam de consistência semanal, revisão e acompanhamento progressivo.",
          icon: Repeat2,
        },
        {
          title: "Reforço pontual",
          text: "Para objetivos específicos como prova, entrevista, viagem ou retomada de inglês.",
          icon: CalendarDays,
        },
        {
          title: "Acompanhamento no AVA",
          text: "Materiais, homeworks e feedbacks ficam organizados na área do aluno.",
          icon: GraduationCap,
        },
        {
          title: "Matrícula por conversa",
          text: "O contato inicial define melhor formato, frequência e disponibilidade antes de qualquer pagamento futuro.",
          icon: MessageCircle,
        },
      ]}
    />
  );
}
