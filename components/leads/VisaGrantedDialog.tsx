"use client";

import { useMemo } from "react";
import type { Lead } from "@/types";
import { buildVisaGrantedEmail } from "@/lib/visa-granted-email";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Copy, PartyPopper, X } from "lucide-react";

/** Parabéns pelo visto aprovado + #HelloFriends, pronto para copiar. */
export function VisaGrantedDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const email = useMemo(() => buildVisaGrantedEmail(lead), [lead]);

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
      toast.success("E-mail de visto aprovado copiado");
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
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <PartyPopper className="w-4 h-4 text-primary" /> Visto aprovado
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">Para {lead.fullName}{lead.email ? ` · ${lead.email}` : ""}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 overflow-y-auto flex-1 min-h-0">
          <div className="rounded-lg border border-border bg-white text-[#1a1a1a] p-4"
            // HTML montado por buildVisaGrantedEmail com texto fixo e nome escapado
            dangerouslySetInnerHTML={{ __html: email.html }} />
        </div>
        <div className="flex justify-end px-5 py-4 border-t border-border flex-shrink-0">
          <Button size="sm" onClick={copiar} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5">
            <Copy className="w-3.5 h-3.5" /> Copiar e-mail
          </Button>
        </div>
      </div>
    </div>
  );
}
