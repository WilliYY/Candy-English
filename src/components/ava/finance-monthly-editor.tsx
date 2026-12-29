"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { CalendarDays, Check, Clock3, LoaderCircle, WalletCards, X } from "lucide-react";
import { loadMonthlyEditor, saveMonthlyEditor } from "@/app/ava/admin/finance-editor-actions";
import type { FinanceEditor } from "@/lib/finance-editor";
import { monthlyTermsForm, type FinanceEditorKey } from "@/lib/validations/finance-editor";
import { FINANCIAL_PAYMENT_METHODS } from "@/lib/validations/admin-users";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const methods = { PIX: "Pix", CASH: "Dinheiro", CREDIT_CARD: "Cartão de crédito", DEBIT_CARD: "Cartão de débito", OTHER: "Outro" };
const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const unavailable = "Não foi possível carregar a ficha. Feche e tente novamente.";
type Props = FinanceEditorKey & { name: string; monthLabel: string; onClose: () => void };

export function FinanceMonthlyEditor({ studentId, year, month, name, monthLabel, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editor, setEditor] = useState<FinanceEditor | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState("");
  const [tab, setTab] = useState<"terms" | "agenda">("terms");
  const busy = useRef(false);
  const router = useRouter();

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    let cancelled = false;
    loadMonthlyEditor({ studentId, year, month }).then(result => {
      if (cancelled) return;
      if (result.ok) setEditor(result.editor);
      else setError(result.message);
    }).catch(() => { if (!cancelled) setError(unavailable); });
    return () => { cancelled = true; el.close(); };
  }, [studentId, year, month]);

  async function save(changes: Record<string, unknown>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const result = await saveMonthlyEditor({ ...changes, studentId, year, month });
      if (!result.ok) setError(result.message);
      else {
        setSuccess(result.message);
        router.refresh();
      }
    } catch {
      setError("Falha na conexão. Atualize a ficha antes de tentar salvar de novo.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="monthly-title" aria-busy={pending}
      onCancel={event => { event.preventDefault(); if (!busy.current) onClose(); }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(32rem,94vw)] max-w-none overflow-y-auto rounded-2xl border border-violet-100 bg-white p-0 text-foreground shadow-2xl backdrop:bg-slate-950/50">
      <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-violet-50 to-sky-50 px-5 py-4">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-bold text-violet-800"><CalendarDays size={15} />{monthLabel} de {year}</p>
          <h2 id="monthly-title" className="mt-1 text-lg font-extrabold wrap-anywhere text-primary">{name}</h2>
        </div>
        <Button type="button" size="icon" variant="outline" aria-label="Fechar ficha" disabled={pending} onClick={onClose}><X /></Button>
      </header>
      <div className="grid gap-4 p-4 sm:p-5">
        {success ? (
          <>
            <p role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"><Check className="size-5 shrink-0" />{success}</p>
            <Button type="button" onClick={onClose}>Concluir</Button>
          </>
        ) : editor ? (
          <>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Parte da ficha">
              {(["terms", "agenda"] as const).map(value => (
                <button key={value} type="button" aria-pressed={tab === value} disabled={pending}
                  className={cn("flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-bold text-slate-600", tab === value && "bg-white text-primary shadow-sm")}
                  onClick={() => { setTab(value); setError(""); }}>
                  {value === "terms" ? <><WalletCards size={16} />Mensalidade</> : <><Clock3 size={16} />Aulas</>}
                </button>
              ))}
            </div>
            <div hidden={tab !== "terms"}>
              <TermsForm editor={editor} period={`${monthLabel} de ${year}`} pending={pending} save={save} />
            </div>
            <div hidden={tab !== "agenda"}>
              <ScheduleForm editor={editor} period={`${monthLabel} de ${year}`} pending={pending} save={save} />
            </div>
          </>
        ) : !error ? <p role="status" className="flex items-center gap-2 p-4 text-sm"><LoaderCircle className="size-4 animate-spin" />Carregando ficha…</p> : null}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      </div>
    </dialog>
  );
}

type FormProps = { editor: FinanceEditor; period: string; pending: boolean; save: (changes: Record<string, unknown>) => Promise<void> };

function TermsForm({ editor, period, pending, save }: FormProps) {
  const forecast = editor.kind === "FORECAST";
  const form = useForm<z.input<typeof monthlyTermsForm>, unknown, z.output<typeof monthlyTermsForm>>({
    resolver: zodResolver(monthlyTermsForm),
    defaultValues: {
      amount: editor.amountCents ? (editor.amountCents / 100).toFixed(2).replace(".", ",") : "",
      paymentDay: editor.paymentDay ?? undefined,
      paymentMethod: FINANCIAL_PAYMENT_METHODS.find(m => m === editor.paymentMethod),
    },
  });
  const submit = (action: "FORECAST" | "CREATE" | "UPDATE") => form.handleSubmit(async ({ amount, ...fields }) => {
    const reais = (amount / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    if (action === "CREATE" && !window.confirm(`Lançar ${reais} com vencimento no dia ${fields.paymentDay} em ${period}? Só essa mensalidade ficará pendente. Os próximos meses usarão esses dados como padrão, sem enviar cobranças.`)) return;
    await save({ action, version: editor.version, amountCents: amount, ...fields });
  });
  const errors = form.formState.errors;
  return (
    <form className="grid gap-4" onSubmit={submit(forecast ? "FORECAST" : "UPDATE")} noValidate>
      <div className="rounded-xl bg-violet-50 px-3 py-2.5 text-sm leading-5 text-slate-700">
        <p className="font-semibold text-violet-900">Vale para este mês e os próximos</p>
        <p className="mt-1">Valor, vencimento e forma de pagamento ficam como padrão até a próxima alteração.
          {forecast ? " Salvar a previsão não gera cobrança." : " Os demais lançamentos e as baixas serão mantidos."}
        </p>
      </div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-3">
        <label className="grid gap-1.5 text-sm font-semibold">Valor (R$)
          <Input inputMode="decimal" placeholder="0,00" disabled={pending} aria-invalid={!!errors.amount} {...form.register("amount")} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">Vencimento
          <NativeSelect disabled={pending} aria-invalid={!!errors.paymentDay} {...form.register("paymentDay", { valueAsNumber: true })}>
            <option value="">Dia</option>
            {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>Dia {i + 1}</option>)}
          </NativeSelect>
        </label>
      </div>
      <label className="grid gap-1.5 text-sm font-semibold">Forma de pagamento
        <NativeSelect disabled={pending} aria-invalid={!!errors.paymentMethod} {...form.register("paymentMethod")}>
          <option value="">Selecione</option>
          {FINANCIAL_PAYMENT_METHODS.map(m => <option key={m} value={m}>{methods[m]}</option>)}
        </NativeSelect>
      </label>
      {Object.keys(errors).length > 0 && <p role="alert" className="text-sm text-red-800">{errors.amount?.message ?? errors.paymentDay?.message ?? errors.paymentMethod?.message}</p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" className="min-h-11 flex-1" disabled={pending}>{forecast ? "Salvar previsão" : "Salvar mensalidade"}</Button>
        {forecast && <Button type="button" className="min-h-11 flex-1" variant="outline" disabled={pending} onClick={submit("CREATE")}>Lançar mensalidade</Button>}
      </div>
    </form>
  );
}

function ScheduleForm({ editor: { agenda }, period, pending, save }: FormProps) {
  const [weekdays, setWeekdays] = useState(agenda?.weekdays ?? []);
  const [time, setTime] = useState(agenda?.time ?? "");
  const [applyMonth, setApply] = useState(false);
  if (!agenda) return <p className="text-sm">Não há vínculo ativo e único com a Agenda. Confira o cadastro do aluno na Secretaria antes de ajustar as aulas.</p>;
  if (!agenda.canEdit) return <p className="text-sm">Para ajustar a rotina, selecione o mês atual ou um mês futuro.</p>;
  return (
    <form className="grid gap-4" onSubmit={event => {
      event.preventDefault();
      if (!time || !weekdays.length || pending) return;
      if (applyMonth && !window.confirm(`Aplicar a rotina em ${period}? As aulas previstas a partir de hoje serão ajustadas, criadas ou retiradas conforme os dias selecionados. Presenças e reposições serão mantidas.`)) return;
      void save({ action: "AGENDA", version: agenda.version, weekdays, time, applyMonth });
    }}>
      <fieldset disabled={pending}>
        <legend className="mb-2 text-sm font-semibold">Dias da semana</legend>
        <div className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map(d => (
            <button type="button" key={d} aria-pressed={weekdays.includes(d)}
              className={cn("min-h-11 rounded-lg border text-xs font-bold sm:text-sm", weekdays.includes(d) ? "border-primary bg-primary text-white" : "bg-white text-primary hover:bg-violet-50")}
              onClick={() => setWeekdays(list => list.includes(d) ? list.filter(v => v !== d) : [...list, d])}>{days[d]}</button>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1.5 text-sm font-semibold">Horário da aula
        <Input type="time" required value={time} onChange={e => setTime(e.target.value)} disabled={pending} />
      </label>
      <label className="flex gap-3 rounded-xl border bg-slate-50 p-3 text-sm">
        <input type="checkbox" checked={applyMonth} onChange={e => setApply(e.target.checked)} disabled={pending} className="mt-0.5 size-4 shrink-0 accent-primary" />
        <span><strong>Aplicar também em {period}</strong>
          <span className="mt-1 block text-xs leading-5 text-slate-600">{agenda.scheduledCount} aula(s) prevista(s) para ajustar. Desmarcado, salva só o horário padrão e os dias da semana.</span>
        </span>
      </label>
      <Button type="submit" className="min-h-11" disabled={pending || !time || !weekdays.length}>{applyMonth ? "Salvar e aplicar no mês" : "Salvar rotina padrão"}</Button>
    </form>
  );
}
