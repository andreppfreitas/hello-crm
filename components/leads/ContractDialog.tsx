"use client";

import { useEffect, useState } from "react";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { billableEnrollments } from "@/lib/commission";
import { estimateEndDate } from "@/lib/quotation";
import { useCRM } from "@/contexts/CRMContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { FileSignature, Loader2, X } from "lucide-react";

const br = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Período do curso como vai no contrato: do primeiro início ao último término.
 * Com dois cursos (inglês + VET, por exemplo), cobre o pacote inteiro.
 */
export function periodoDoCurso(q: Quotation): string {
  const inicios = q.courses.map((c) => c.startDate).filter(Boolean) as string[];
  const fins = q.courses
    .map((c) => c.endDate || (c.startDate ? estimateEndDate(c.startDate, c.durationLabel) : undefined))
    .filter(Boolean) as string[];
  if (!inicios.length || !fins.length) return "";
  const de = inicios.sort()[0], ate = fins.sort().at(-1)!;
  // Semanas como o 1Enrol informa (soma dos cursos); sem isso, pela distância das datas
  const rotulos = q.courses.map((c) => /(\d+)\s*(?:semana|week)/i.exec(c.durationLabel ?? "")?.[1]);
  const semanas = rotulos.every(Boolean)
    ? rotulos.reduce((s, n) => s + Number(n), 0)
    : Math.round((Date.parse(ate) - Date.parse(de)) / (7 * 86400000));
  return `${semanas} weeks (${br(de)} to ${br(ate)})`;
}

/**
 * Gera o contrato da Hello preenchido. Os campos vêm do aluno e da última
 * cotação; o que for digitado aqui fica gravado para a próxima vez.
 */
export function ContractDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { refreshLeads } = useCRM();
  const fechadas = billableEnrollments(lead);
  const matriculas = fechadas.length ? fechadas : (lead.enrollments ?? []).filter((e) => e.course?.trim());

  const [f, setF] = useState({
    fullName: lead.passportFullName || lead.fullName,
    passportNumber: lead.passportNumber ?? "",
    address: lead.residentialAddress ?? "",
    schools: [...new Set(matriculas.map((e) => e.school?.trim()).filter(Boolean))].join(" + "),
    courses: matriculas.map((e) => e.course?.trim()).filter(Boolean).join(" + "),
    courseLength: "",
    city: "Sydney",
    state: "NSW",
  });
  const [gerando, setGerando] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  // Duração vem da cotação mais recente, que tem o que o 1Enrol informou
  useEffect(() => {
    fetch(`/api/quotations?leadId=${lead.id}`).then((r) => r.json()).then((d) => {
      const q: Quotation | undefined = d.quotations?.[0];
      if (!q) return;
      setF((s) => ({
        ...s,
        courseLength: s.courseLength || periodoDoCurso(q),
        schools: s.schools || [...new Set(q.courses.map((c) => c.school).filter(Boolean))].join(" + "),
        courses: s.courses || q.courses.map((c) => c.course).filter(Boolean).join(" + "),
      }));
    }).catch(() => {});
  }, [lead.id]);

  const faltando = [
    !f.fullName.trim() && "nome completo",
    !f.passportNumber.trim() && "número do passaporte",
    !f.address.trim() && "endereço",
  ].filter(Boolean) as string[];

  async function gerar() {
    setGerando(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/contract`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error ?? "Não consegui gerar o contrato");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Contrato Hello Australia - ${f.fullName}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Contrato gerado — passaporte e endereço ficaram salvos no aluno");
      refreshLeads();
      onClose();
    } catch {
      toast.error("Erro de conexão");
    } finally {
      setGerando(false);
    }
  }

  const campo = (k: keyof typeof f, rotulo: string, ph?: string, obrigatorio = false) => (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">
        {rotulo}{obrigatorio && <span className="text-red-400"> *</span>}
      </label>
      <Input value={f[k]} onChange={(e) => set(k, e.target.value)} placeholder={ph} className="bg-secondary/50" />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto glass-card rounded-2xl border border-border shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-primary" /> Contrato de prestação de serviços
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <p className="text-xs text-muted-foreground">
          Confira como está no passaporte. O sistema ajusta a fonte de cada campo para caber no espaço do contrato.
        </p>

        <div className="space-y-3">
          {campo("fullName", "Nome completo (como no passaporte)", "Julia Braga Mecene", true)}
          {campo("passportNumber", "Número do passaporte", "GA123456", true)}
          {campo("address", "Endereço", "12/34 Smith St, Bondi Junction NSW 2022", true)}
          {campo("schools", "Escola(s)")}
          {campo("courses", "Curso(s)")}
          {campo("courseLength", "Duração do curso (semanas e período)", "88 weeks (24/08/2026 to 28/04/2028)")}
          <div className="grid grid-cols-2 gap-3">
            {campo("city", "Cidade (assinatura)")}
            {campo("state", "Estado (assinatura)")}
          </div>
        </div>

        {faltando.length > 0 && (
          <p className="text-xs text-amber-400">Falta: {faltando.join(", ")}.</p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
          <Button size="sm" disabled={gerando || faltando.length > 0} onClick={gerar}
            className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5">
            {gerando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSignature className="w-3.5 h-3.5" />}
            Gerar contrato (.docx)
          </Button>
        </div>
      </div>
    </div>
  );
}
