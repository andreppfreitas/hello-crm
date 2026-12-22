"use client";

import { useEffect, useRef, useState } from "react";
import type { Lead } from "@/types";
import { useCRM } from "@/contexts/CRMContext";
import { CoeEmailDialog } from "./CoeEmailDialog";

/**
 * Fica no layout do painel e observa as etapas dos alunos. Quando alguém vai
 * para "CoE Issued" — no pipeline, no perfil, onde for — abre o e-mail do CoE.
 * Casal/família move junto: abre um e-mail só, do titular.
 */
export function StageEmailWatcher() {
  const { leads } = useCRM();
  const anterior = useRef<Map<string, string> | null>(null);
  const [coe, setCoe] = useState<Lead | null>(null);

  useEffect(() => {
    const atual = new Map(leads.map((l) => [l.id, l.stage]));
    const antes = anterior.current;
    anterior.current = atual;
    if (!antes) return; // primeira carga: nada mudou ainda

    const chegaram = leads.filter((l) => l.stage === "coe_issued" && antes.has(l.id) && antes.get(l.id) !== "coe_issued");
    if (!chegaram.length) return;
    const titular = chegaram.find((l) => l.groupRole !== "member") ?? chegaram[0];
    setCoe(titular);
  }, [leads]);

  return coe ? <CoeEmailDialog lead={coe} onClose={() => setCoe(null)} /> : null;
}
