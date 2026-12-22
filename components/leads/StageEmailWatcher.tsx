"use client";

import { useEffect, useRef, useState } from "react";
import type { Lead } from "@/types";
import { useCRM } from "@/contexts/CRMContext";
import { CoeEmailDialog } from "./CoeEmailDialog";
import { VisaLodgedDialog } from "./VisaLodgedDialog";
import { VisaGrantedDialog } from "./VisaGrantedDialog";

/**
 * Fica no layout do painel e observa as etapas dos alunos. Quando alguém vai
 * para "CoE Issued", "Visa Application Lodged" ou "Visa Granted" — no pipeline, no perfil, onde for — abre o e-mail daquela etapa.
 * Casal/família move junto: abre um e-mail só, do titular.
 */
export function StageEmailWatcher() {
  const { leads } = useCRM();
  const anterior = useRef<Map<string, string> | null>(null);
  const [aberto, setAberto] = useState<{ lead: Lead; etapa: "coe_issued" | "visa_lodged" | "visa_granted" } | null>(null);

  useEffect(() => {
    const atual = new Map(leads.map((l) => [l.id, l.stage]));
    const antes = anterior.current;
    anterior.current = atual;
    if (!antes) return; // primeira carga: nada mudou ainda

    for (const etapa of ["coe_issued", "visa_lodged", "visa_granted"] as const) {
      const chegaram = leads.filter((l) => l.stage === etapa && antes.has(l.id) && antes.get(l.id) !== etapa);
      if (!chegaram.length) continue;
      setAberto({ lead: chegaram.find((l) => l.groupRole !== "member") ?? chegaram[0], etapa });
      return;
    }
  }, [leads]);

  if (!aberto) return null;
  const fechar = () => setAberto(null);
  if (aberto.etapa === "coe_issued") return <CoeEmailDialog lead={aberto.lead} onClose={fechar} />;
  if (aberto.etapa === "visa_lodged") return <VisaLodgedDialog lead={aberto.lead} onClose={fechar} />;
  return <VisaGrantedDialog lead={aberto.lead} onClose={fechar} />;
}
