"use client";

import { useEffect, useMemo, useState } from "react";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { useCRM } from "@/contexts/CRMContext";
import { buildEnrolmentEmail, suggestEnrolment, type EnrolmentInput } from "@/lib/enrolment-request";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ClipboardList, Copy, TriangleAlert, X } from "lucide-react";

const CAMPOS: { k: keyof EnrolmentInput; rotulo: string; ph?: string; largo?: boolean; area?: boolean }[] = [
  { k: "recipient", rotulo: "Para (nome de quem vai aplicar)", ph: "Lucia" },
  { k: "quoteNumber", rotulo: "Nº da cotação" },
  { k: "quoteUrl", rotulo: "Link da cotação no 1Enrol", ph: "https://app.1enrol.com/#/quote/…/edit", largo: true },
  { k: "name", rotulo: "Nome completo", largo: true },
  { k: "email", rotulo: "E-mail" },
  { k: "mobile", rotulo: "Telefone" },
  { k: "marital", rotulo: "Estado civil", ph: "Single" },
  { k: "specialNeeds", rotulo: "Necessidade especial (N ou qual)" },
  { k: "auAddress", rotulo: "Endereço na Austrália", largo: true },
  { k: "homeAddress", rotulo: "Endereço no Brasil", largo: true },
  { k: "emergencyName", rotulo: "Contato de emergência" },
  { k: "emergencyPhone", rotulo: "Telefone de emergência" },
  { k: "emergencyEmail", rotulo: "E-mail de emergência", largo: true },
  { k: "paymentPlan", rotulo: "Payment plan (parcelas da escola)", largo: true, area: true },
  { k: "notes", rotulo: "Observações", largo: true, area: true },
];

/**
 * Pedido de matrícula ao time operacional. Vem preenchido com o que o aluno e a
 * cotação já têm; o resto se completa aqui (ou fica em branco). Ao copiar, os
 * dados novos ficam salvos no aluno e o link do 1Enrol na cotação.
 */
export function EnrolmentRequestDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { updateLead } = useCRM();
  const [q, setQ] = useState<Quotation | undefined>();
  const [f, setF] = useState<EnrolmentInput>(() => suggestEnrolment(lead));
  const email = useMemo(() => buildEnrolmentEmail(f), [f]);

  useEffect(() => {
    fetch(`/api/quotations?leadId=${lead.id}`).then((r) => r.json()).then((d) => {
      const cot: Quotation | undefined = d.quotations?.[0];
      if (!cot) return;
      setQ(cot);
      const s = suggestEnrolment(lead, cot);
      setF((x) => ({ ...x, quoteUrl: x.quoteUrl || s.quoteUrl, quoteNumber: x.quoteNumber || s.quoteNumber, paymentPlan: x.paymentPlan || s.paymentPlan }));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(email.text);
    } catch {
      toast.error("O navegador bloqueou a cópia. Selecione e copie manualmente.");
      return;
    }
    // Guarda o que foi digitado para não pedir de novo
    updateLead(lead.id, {
      email: f.email.trim() || lead.email,
      phone: f.mobile.trim() || lead.phone,
      maritalStatus: f.marital.trim() || undefined,
      residentialAddress: f.auAddress.trim() || undefined,
      homeAddress: f.homeAddress.trim() || undefined,
      emergencyContactName: f.emergencyName.trim() || undefined,
      emergencyContactPhone: f.emergencyPhone.trim() || undefined,
      emergencyContactEmail: f.emergencyEmail.trim() || undefined,
      specialNeeds: f.specialNeeds.trim() || undefined,
    });
    if (q && f.quoteUrl.trim() && f.quoteUrl.trim() !== q.enrolUrl) {
      fetch(`/api/quotations/${q.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrolUrl: f.quoteUrl.trim() }),
      }).catch(() => {});
    }
    toast.success("Pedido copiado — dados salvos no aluno");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-5xl max-h-[92vh] flex flex-col glass-card rounded-2xl border border-border shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-primary" /> Pedido de matrícula · time operacional
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="grid md:grid-cols-2 gap-5 p-5 overflow-y-auto flex-1 min-h-0">
          <div className="grid grid-cols-2 gap-3 content-start">
            {CAMPOS.map(({ k, rotulo, ph, largo, area }) => (
              <label key={k} className={`space-y-1 ${largo ? "col-span-2" : ""}`}>
                <span className={`text-xs ${!f[k].trim() && ["quoteUrl", "homeAddress", "emergencyName", "emergencyPhone", "auAddress", "mobile", "email"].includes(k) ? "text-amber-400" : "text-muted-foreground"}`}>{rotulo}</span>
                {area
                  ? <textarea value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} rows={k === "paymentPlan" ? 5 : 2}
                      className="w-full rounded-md border border-border bg-secondary/50 px-3 py-2 text-sm font-mono" />
                  : <Input value={f[k]} placeholder={ph} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="bg-secondary/50" />}
              </label>
            ))}
          </div>

          <div className="space-y-2 min-w-0">
            {email.missing.length > 0 && (
              <p className="text-xs text-amber-400 flex items-start gap-1.5">
                <TriangleAlert className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                Em branco: {email.missing.join(", ")}. Pode mandar assim mesmo, ou preencher ao lado.
              </p>
            )}
            <pre className="rounded-lg border border-border bg-white text-[#1a1a1a] p-4 text-[12.5px] leading-relaxed whitespace-pre-wrap font-sans">{email.text}</pre>
          </div>
        </div>

        <div className="flex justify-end px-5 py-4 border-t border-border flex-shrink-0">
          <Button size="sm" onClick={copiar} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5">
            <Copy className="w-3.5 h-3.5" /> Copiar pedido
          </Button>
        </div>
      </div>
    </div>
  );
}
