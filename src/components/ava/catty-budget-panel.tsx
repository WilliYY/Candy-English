"use client";

import { useActionState } from "react";
import { CircleDollarSign, ChevronDown } from "lucide-react";
import type { CattySpendOverview } from "@/lib/catty-budget-admin";
import { cattyBudgetAction } from "@/app/ava/rotina/actions";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 4 });
const labels: Record<string, string> = { ava: "Site e app", whatsapp: "WhatsApp privado", morning: "Bom-dia" };

export function CattyBudgetPanel({ data }: { data: CattySpendOverview }) {
  const [notice, action, pending] = useActionState(cattyBudgetAction, "");
  const used = data.month + data.reserved;
  const percentage = data.limit === null ? null : data.limit === 0 ? 100 : Math.min(100, used * 100 / data.limit);
  return <section aria-labelledby="budget-heading" className="my-4 min-w-0 rounded-xl border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="budget-heading" className="flex items-center gap-2 text-xl font-bold text-primary"><CircleDollarSign aria-hidden className="size-5"/>Uso da Catty</h2>
      <span className="text-sm text-muted-foreground">Mês atual · São Paulo</span>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {[["Hoje", data.today], ["Mês", data.month], ["Reservado", data.reserved], ["Limite mensal", data.limit]].map(([label, value]) =>
        <div key={label} className="min-w-0 rounded-lg bg-muted/50 p-3"><p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 break-words text-lg font-bold tabular-nums">{typeof value === "number" ? brl.format(value) : "Sem teto"}</p></div>)}
    </div>
    {percentage !== null && <><progress aria-label="Orçamento utilizado ou reservado" className="mt-3 h-2 w-full accent-primary" value={percentage} max={100}/>
      {percentage >= 80 && <p role="status" className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
        {percentage >= 100 ? "Limite atingido. O chat continua com a tutoria local." : "Atenção, já foram usados ou reservados pelo menos 80% do limite."}</p>}</>}
    <ul className="mt-3 divide-y">{data.channels.map(row => <li key={row.channel} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <div><strong>{labels[row.channel]}</strong><p className="text-xs text-muted-foreground">{row.calls} tentativas · {row.rejected} recusadas · {row.tokens.toLocaleString("pt-BR")} tokens {row.models && "· " + row.models}</p></div>
      <strong className="tabular-nums">{brl.format(row.cost)}</strong></li>)}</ul>
    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Estimativa desde a ativação do painel, com a cotação de cada chamada, sem impostos ou descontos de cache. Reservas incluem solicitações em andamento ou sem confirmação de uso. O teto vale para as três funções acima. O Listening usa outra conta.</p>
    <details className="mt-4 border-t pt-3"><summary className="flex cursor-pointer items-center gap-1 text-sm font-semibold text-primary">Configurar orçamento <ChevronDown aria-hidden className="size-4"/></summary>
      <form key={data.version} action={action} className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <input type="hidden" name="version" value={data.version}/>
        <label>Teto mensal em reais<input className="mt-1 block w-full rounded-lg border bg-background p-2" inputMode="decimal" name="limit" defaultValue={data.limit?.toFixed(2).replace(".", ",") ?? ""} placeholder="Sem teto monetário"/></label>
        <label>Reais por dólar<input className="mt-1 block w-full rounded-lg border bg-background p-2" inputMode="decimal" name="rate" required defaultValue={data.rate.toFixed(2).replace(".", ",")}/></label>
        <p className="text-xs text-muted-foreground sm:col-span-2">Use 0 para pausar a IA paga ou deixe o teto vazio para manter apenas as cotas de chamadas. A cotação é manual e afeta as próximas chamadas.</p>
        <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50">{pending ? "Salvando…" : "Salvar orçamento"}</button>
        <p role="status" className="self-center">{notice}</p>
      </form>
    </details>
  </section>;
}
