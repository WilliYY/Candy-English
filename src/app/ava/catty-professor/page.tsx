import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, GraduationCap, Target } from "lucide-react";
import { AvaWorkspaceShell } from "@/components/ava/ava-workspace-shell";
import { CattyTeacherCopy } from "@/components/ava/catty-teacher-copy";
import { Button } from "@/components/ui/button";
import { requireAvaRole } from "@/lib/authorization";
import { getTeacherPractice, teacherPracticeQuery } from "@/lib/catty-teacher";

export const metadata: Metadata = { title: "Prática e evolução | Catty" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const path = "/ava/catty-professor";
const field = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-2 font-normal";
const card = "min-w-0 space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5";
const heading = "flex items-center gap-2 text-lg font-bold";
type Params = Record<string, string | string[] | undefined>;

export default async function TeacherPracticePage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await requireAvaRole(["ADMIN", "TEACHER"], path);
  const query = teacherPracticeQuery.safeParse(await searchParams);
  if (!query.success) redirect(path);
  const data = await getTeacherPractice(session.user, query.data);
  if (!data) redirect("/ava/login");
  const { student, report, material, level, topic, version } = data;
  const worksheet = [
    material.instructions, ...material.questions.map((q, i) => (i + 1) + ". " + q.prompt),
    "", "Desafio da semana", material.challenge,
  ].join("\n");
  const nextSet = new URLSearchParams({ topic, level, version: String((version + 1) % 6) });
  if (student) nextSet.set("student", student.id);
  return (
    <AvaWorkspaceShell area="AVA">
      <div className="mx-auto max-w-6xl space-y-5 pb-24">
        <header className="space-y-1">
          <p className="text-sm font-semibold text-primary">Catty · Área pedagógica</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Prática e evolução</h1>
          <p className="text-sm text-muted-foreground">Acompanhe os exercícios da Catty e prepare a próxima aula.</p>
        </header>
        <section className={card} aria-label="Progresso individual">
          <form action={path} className="flex flex-wrap items-end gap-3">
            <label className="min-w-0 grow basis-56 text-sm font-semibold">Aluno
              <select key={student?.id} className={field} name="student" defaultValue={student?.id ?? ""}>
                <option value="">Visão geral da escola</option>
                {data.students.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <Button className="h-11" type="submit">Consultar evolução</Button>
          </form>
          {data.unavailable && <p role="alert">Aluno indisponível. Escolha um cadastro ativo.</p>}
          {student && (
            <>
              <h2 className={heading}><GraduationCap className="shrink-0" aria-hidden /><span className="break-words">{student.name}</span></h2>
              {report.attempts ? (
                <>
                  <p className="text-sm"><strong>{report.correct} acertos em {report.attempts} tentativas</strong> · {report.due} tópicos para revisar agora</p>
                  <ul className="divide-y">
                    {report.topics.map((row) => (
                      <li key={row.id} className="grid gap-2 py-3 text-sm sm:grid-cols-3 sm:items-center">
                        <div><strong>{row.label}</strong><p className="text-muted-foreground">Última prática em {row.lastPractice}</p></div>
                        <div>{row.correct} de {row.attempts} acertos
                          <progress aria-label={"Acertos em " + row.label} className="mt-1 block h-2 w-full accent-primary" value={row.correct} max={row.attempts || 1} />
                        </div>
                        <div className="sm:text-right">
                          <strong className={row.due ? "text-amber-800" : "text-emerald-800"}>{row.due ? "Revisar agora" : "Revisão em " + row.review}</strong>
                          <p>{row.streak} acertos seguidos nas revisões</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <p className="text-sm text-muted-foreground">Ainda não há exercícios corrigidos pela Catty para este aluno.</p>}
            </>
          )}
        </section>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(230px,1fr)_minmax(0,2fr)]">
          <section className={card}>
            <h2 className={heading}><Target aria-hidden className="shrink-0" />Erros frequentes</h2>
            <p className="text-sm text-muted-foreground">Total acumulado entre os alunos ativos da escola.</p>
            {data.frequent.length ? (
              <ol className="divide-y">
                {data.frequent.map((row) => (
                  <li key={row.id} className="py-3 text-sm">
                    <Link href={{ pathname: path, query: { student: student?.id, topic: row.id }, hash: "aula" }} className="font-semibold underline underline-offset-4">{row.label}</Link>
                    <p className="mt-1">{row.errors} erros em {row.attempts} tentativas</p>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm">Nenhum erro registrado.</p>}
          </section>
          <section id="aula" className={card}>
            <h2 className={heading}><BookOpen aria-hidden />Preparar aula</h2>
            <form key={[student?.id, topic, level, version].join("-")} action={path + "#aula"} className="grid gap-3 sm:grid-cols-2">
              {student && <input type="hidden" name="student" value={student.id} />}
              <label className="min-w-0 text-sm font-semibold">Tópico
                <select name="topic" className={field} defaultValue={topic}>
                  {data.choices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-sm font-semibold">Nível do material
                <select name="level" className={field} defaultValue={level}>
                  {data.levels.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <Button className="h-11 sm:col-span-2" type="submit" name="version" value={(version + 1) % 6}>Gerar exercícios</Button>
            </form>
            <div className="space-y-1 rounded-xl bg-violet-50 p-4 text-sm text-violet-950">
              <h3 className="font-bold">Sugestão de aula</h3>
              <p>{material.activity}</p><p>{material.focus}</p>
            </div>
            <h3 className="font-semibold">{material.instructions}</h3>
            <ol className="list-decimal space-y-2 pl-6" lang="en">
              {material.questions.map(({ prompt }) => <li key={prompt}>{prompt}</li>)}
            </ol>
            <details className="rounded-lg border p-3 text-sm">
              <summary className="cursor-pointer font-semibold">Ver gabarito</summary>
              <ol className="mt-3 list-decimal space-y-1 pl-5" lang="en">
                {material.questions.map(({ solution }) => <li key={solution}>{solution}</li>)}
              </ol>
            </details>
            <div className="space-y-1 rounded-xl bg-emerald-50 p-4 text-emerald-950">
              <h3 className="font-bold">Desafio da semana</h3>
              <p>{material.challenge}</p>
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <CattyTeacherCopy key={worksheet} text={worksheet} />
              <Link href={path + "?" + nextSet + "#aula"} className="text-sm font-semibold underline">Outra série</Link>
            </div>
            <p className="text-xs text-muted-foreground">Rascunho local para revisão do professor. Nada é enviado ou publicado automaticamente.</p>
          </section>
        </div>
      </div>
    </AvaWorkspaceShell>
  );
}
