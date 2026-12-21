"use client";

import { useMemo, useState } from "react";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { useCRM } from "@/contexts/CRMContext";
import { buildOshcEmail, suggestOshc, type OshcInput } from "@/lib/oshc-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Copy, ShieldCheck, TriangleAlert, X } from "lucide-react";

/**
 * Pedido de OSHC ao time: assunto e corpo prontos para copiar.
 * Seguradora, datas e dependentes vêm da cotação e do grupo do aluno; dá para
 * ajustar aqui antes de copiar.
 */
export function OshcEmailDialog({ lead, quotation, onClose }: {
  lead: Lead; quotation?: Quotation; onClose: () => void;
}) {
  const { leads } = useCRM();
  const grupo = lead.groupId ? leads.filter((l) => l.groupId === lead.groupId) : [];
  const [f, setF] = useState<OshcInput>(() => suggestOshc(lead, quotation, grupo));
  const email = useMemo(() => buildOshcEmail(f), [f]);
  const set = <K extends keyof OshcInput>(k: K, v: OshcInput[K]) => setF((s) => ({ ...s, [k]: v }));

  async function copiar(texto: string, oque: string, html?: string) {
    try {
      if (html && typeof ClipboardItem !== "undefined") {
        // Com HTML a tabela cola pronta no Outlook/Gmail; o texto puro é o reserva
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([texto], { type: "text/plain" }),
        })]);
      } else {
        await navigator.clipboard.writeText(texto);
      }
      toast.success(`${oque} copiado`);
    } catch {
      toast.error("O navegador bloqueou a cópia. Selecione e copie manualmente.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col glass-card rounded-2xl border border-border shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" /> Pedido de OSHC
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1 col-span-2 sm:col-span-1">
              <span className="text-xs text-muted-foreground">Seguradora</span>
              <Input value={f.provider} onChange={(e) => set("provider", e.target.value)} placeholder="BUPA" className="bg-secondary/50" />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-muted-foreground">Início</span>
              <Input type="date" value={f.start} onChange={(e) => set("start", e.target.value)} className="bg-secondary/50" />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-muted-foreground">Fim</span>
              <Input type="date" value={f.end} onChange={(e) => set("end", e.target.value)} className="bg-secondary/50" />
            </label>
            <label className="space-y-1 col-span-2 sm:col-span-1">
              <span className="text-xs text-muted-foreground">Tipo</span>
              <select value={`${f.renew ? "renew" : "new"}-${f.kind}`}
                onChange={(e) => { const [r, k] = e.target.value.split("-"); setF((s) => ({ ...s, renew: r === "renew", kind: k as OshcInput["kind"] })); }}
                className="w-full h-9 rounded-md border border-border bg-secondary/50 px-2 text-sm">
                {(["renew", "new"] as const).flatMap((r) => (["single", "couple", "family"] as const).map((k) => (
                  <option key={`${r}-${k}`} value={`${r}-${k}`}>{r === "renew" ? "Renovação" : "Novo"} · {k}</option>
                )))}
              </select>
            </label>
          </div>
          {!quotation && (
            <p className="text-xs text-muted-foreground">Sem cotação no aluno: preencha seguradora e datas acima.</p>
          )}
          {email.missing.length > 0 && (
            <p className="text-xs text-amber-400 flex items-center gap-1.5">
              <TriangleAlert className="w-3.5 h-3.5" /> Falta: {email.missing.join(", ")}.
            </p>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Assunto</span>
              <Button size="sm" variant="outline" className="h-7 gap-1" onClick={() => copiar(email.subject, "Assunto")}>
                <Copy className="w-3 h-3" /> Copiar assunto
              </Button>
            </div>
            <p className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm font-mono break-words">{email.subject}</p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Corpo</span>
              <Button size="sm" className="h-7 gap-1 bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => copiar(email.text, "Corpo do e-mail", email.html)}>
                <Copy className="w-3 h-3" /> Copiar corpo
              </Button>
            </div>
            <div className="rounded-lg border border-border bg-white text-[#1a1a1a] p-4 max-h-[40vh] overflow-auto"
              // HTML montado por buildOshcEmail com todos os valores escapados
              dangerouslySetInnerHTML={{ __html: email.html }} />
          </div>
        </div>
      </div>
    </div>
  );
}
