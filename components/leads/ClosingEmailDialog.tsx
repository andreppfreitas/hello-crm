"use client";

import { useMemo, useState } from "react";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { buildClosingEmail } from "@/lib/closing-email";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Copy, Check, Mail, X, TriangleAlert } from "lucide-react";

/**
 * Corpo do e-mail "Leia com ATENÇÃO", pronto para copiar e colar no e-mail.
 * Copia como texto formatado (negrito, link) e como texto puro, então cola
 * bem tanto no Gmail/Outlook quanto num campo simples.
 */
export function ClosingEmailDialog({ lead, quotation, onClose }: {
  lead: Lead; quotation: Quotation; onClose: () => void;
}) {
  const email = useMemo(() => buildClosingEmail(lead, quotation), [lead, quotation]);
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      if (typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([email.html], { type: "text/html" }),
          "text/plain": new Blob([email.text], { type: "text/plain" }),
        })]);
      } else {
        await navigator.clipboard.writeText(email.text);
      }
      setCopiado(true);
      toast.success("E-mail copiado — é só colar no corpo da mensagem");
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      toast.error("O navegador bloqueou a cópia. Selecione o texto e copie manualmente.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col glass-card rounded-2xl border border-border shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Mail className="w-4 h-4 text-primary" /> E-mail de fechamento
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Para {lead.fullName}{lead.email ? ` · ${lead.email}` : ""}
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto flex-1 min-h-0">
          {email.missing.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-1">
              <p className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                <TriangleAlert className="w-3.5 h-3.5" /> Confira antes de mandar
              </p>
              {email.missing.map((m) => <p key={m} className="text-xs text-muted-foreground">• Falta: {m}</p>)}
              <p className="text-xs text-muted-foreground">Esses pontos ficaram marcados no texto como [PREENCHER].</p>
            </div>
          )}

          <div className="rounded-xl border border-border bg-white text-[#1a1a1a] p-4 text-[13px] leading-relaxed max-h-[55vh] overflow-y-auto"
            // HTML gerado por nós a partir de dados do CRM, já escapado em buildClosingEmail
            dangerouslySetInnerHTML={{ __html: email.html }} />
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-border flex-shrink-0">
          <p className="text-xs text-muted-foreground">
            Valor da transferência: <span className="text-foreground font-semibold">AUD {email.total.toLocaleString("en-AU", { minimumFractionDigits: 2 })}</span>
          </p>
          <Button size="sm" onClick={copiar} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5">
            {copiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiado ? "Copiado" : "Copiar e-mail"}
          </Button>
        </div>
      </div>
    </div>
  );
}
