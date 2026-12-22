"use client";

import { useMemo, useState } from "react";
import type { Lead } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { buildFirstContactEmail, idiomaDoAluno, type Idioma } from "@/lib/first-contact-email";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Copy, MessageSquareText, TriangleAlert, X } from "lucide-react";

const IDIOMAS: { k: Idioma; label: string }[] = [
  { k: "pt", label: "Português" },
  { k: "es", label: "Español" },
  { k: "en", label: "English" },
];

/** Primeiro contato (visto vencendo), no idioma escolhido, pronto para copiar. */
export function FirstContactDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { user } = useAuth();
  const [idioma, setIdioma] = useState<Idioma>(() => idiomaDoAluno(lead));
  const email = useMemo(() => buildFirstContactEmail(lead, user?.displayName ?? "", idioma), [lead, user, idioma]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(email.text);
      toast.success("Primeiro contato copiado");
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
              <MessageSquareText className="w-4 h-4 text-primary" /> Primeiro contato
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">Para {lead.fullName}{lead.email ? ` · ${lead.email}` : ""}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto flex-1 min-h-0">
          <div className="flex rounded-lg border border-border overflow-hidden w-fit">
            {IDIOMAS.map(({ k, label }) => (
              <button key={k} onClick={() => setIdioma(k)}
                className={`px-3 py-1.5 text-xs ${idioma === k ? "bg-primary text-primary-foreground" : "hover:bg-secondary/60"}`}>
                {label}
              </button>
            ))}
          </div>
          {email.missing.length > 0 && (
            <p className="text-xs text-amber-400 flex items-center gap-1.5">
              <TriangleAlert className="w-3.5 h-3.5" /> Falta: {email.missing.join(", ")} — cadastre no aluno ou troque o [DATA] ao colar.
            </p>
          )}
          <pre className="rounded-lg border border-border bg-white text-[#1a1a1a] p-4 text-[13px] leading-relaxed whitespace-pre-wrap font-sans">{email.text}</pre>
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
