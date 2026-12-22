"use client";

import { useEffect, useMemo, useState } from "react";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { buildCoeEmail, suggestCoe, type CoeInput } from "@/lib/coe-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Copy, GraduationCap, TriangleAlert, X } from "lucide-react";

/** E-mail "recebemos o seu COE", pronto para copiar. */
export function CoeEmailDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const [f, setF] = useState<CoeInput>(() => suggestCoe(lead));
  const email = useMemo(() => buildCoeEmail(f), [f]);

  // Sem matrícula no aluno, curso e escola vêm da última cotação
  useEffect(() => {
    if (f.course && f.school) return;
    fetch(`/api/quotations?leadId=${lead.id}`).then((r) => r.json()).then((d) => {
      const q: Quotation | undefined = d.quotations?.[0];
      if (!q) return;
      const s = suggestCoe({ ...lead, enrollments: [] }, q);
      setF((x) => ({ ...x, course: x.course || s.course, school: x.school || s.school }));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(email.text);
      toast.success("E-mail do CoE copiado");
    } catch {
      toast.error("O navegador bloqueou a cópia. Selecione e copie manualmente.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto glass-card rounded-2xl border border-border shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-primary" /> CoE recebido
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">Para {lead.fullName}{lead.email ? ` · ${lead.email}` : ""}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 col-span-2">
            <span className="text-xs text-muted-foreground">Curso</span>
            <Input value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} className="bg-secondary/50" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Instituição</span>
            <Input value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} className="bg-secondary/50" />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground mt-5 cursor-pointer">
            <input type="checkbox" checked={f.complemento} onChange={(e) => setF({ ...f, complemento: e.target.checked })} />
            Novo CoE (complemento do curso)
          </label>
        </div>

        {email.missing.length > 0 && (
          <p className="text-xs text-amber-400 flex items-center gap-1.5">
            <TriangleAlert className="w-3.5 h-3.5" /> Falta: {email.missing.join(", ")}.
          </p>
        )}

        <pre className="rounded-lg border border-border bg-white text-[#1a1a1a] p-4 text-[13px] leading-relaxed whitespace-pre-wrap font-sans">{email.text}</pre>

        <div className="flex justify-end">
          <Button size="sm" onClick={copiar} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5">
            <Copy className="w-3.5 h-3.5" /> Copiar e-mail
          </Button>
        </div>
      </div>
    </div>
  );
}
