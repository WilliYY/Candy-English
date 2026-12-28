"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CattyTeacherCopy({ text }: { text: string }) {
  const [status, setStatus] = useState<"idle" | "done" | "manual">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("done");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <div className="space-y-2">
      <Button type="button" onClick={copy} variant="outline">
        <Copy aria-hidden /> Copiar sem gabarito
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {status === "done" && "Atividade copiada."}
        {status === "manual" && "Selecione o texto abaixo e copie."}
      </p>
      {status === "manual" && (
        <textarea className="w-full rounded-lg border p-3" readOnly aria-label="Texto para copiar" rows={6}
          value={text} onFocus={(event) => event.currentTarget.select()} />
      )}
    </div>
  );
}
