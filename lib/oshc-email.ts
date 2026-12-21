import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { estimateEndDate } from "./quotation";
import { visaKind } from "./closing-email";

/**
 * Pedido de emissão do OSHC para o time, enviado quando o aluno paga o seguro.
 * O assunto segue o padrão da Hello:
 *   OSHC_(renew) - (BUPA) for (single) (Nome) date (19/03/2027) to (24/04/2029)
 */

export interface OshcInput {
  provider: string;
  /** ISO yyyy-mm-dd */
  start: string;
  end: string;
  renew: boolean;
  kind: "single" | "couple" | "family";
  studentName: string;
  studentEmail: string;
  dependents: string[];
}

const dmy = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "[PREENCHER]");

/** Seguradoras que a Hello trabalha, pelo nome que aparece na cotação. */
const SEGURADORAS: [RegExp, string][] = [
  [/bupa/i, "BUPA"],
  [/\bnib\b/i, "NIB"],
  [/allianz/i, "Allianz"],
  [/medibank|\bahm\b/i, "Medibank"],
  [/\bhm\b|health partners/i, "HM"],
];

/** Sugestão a partir do aluno e da cotação; tudo continua editável na tela. */
export function suggestOshc(lead: Lead, q: Quotation | undefined, grupo: Lead[]): OshcInput {
  const seguro = q?.costGroups.find((g) => /seguro|health|oshc/i.test(g.title));
  const nomeSeguro = [seguro?.brandName, seguro?.title, ...(seguro?.lines.map((l) => l.label) ?? [])].join(" ");
  const provider = SEGURADORAS.find(([re]) => re.test(nomeSeguro))?.[1] ?? seguro?.brandName ?? "";

  // Cobertura: do início do primeiro curso ao fim do último (datas da cotação)
  const cursos = q?.courses ?? [];
  const inicios = cursos.map((c) => c.startDate).filter(Boolean) as string[];
  const fins = cursos
    .map((c) => c.endDate || (c.startDate ? estimateEndDate(c.startDate, c.durationLabel) : undefined))
    .filter(Boolean) as string[];

  const onshore = q?.studentLocation ? q.studentLocation === "onshore" : !lead.isOffshore;
  return {
    provider,
    start: inicios.sort()[0] ?? "",
    end: fins.sort().at(-1) ?? "",
    renew: onshore,
    kind: visaKind(lead).toLowerCase() as OshcInput["kind"],
    studentName: lead.fullName.trim(),
    studentEmail: lead.email?.trim() ?? "",
    dependents: grupo.filter((g) => g.id !== lead.id).map((g) => g.fullName.trim()),
  };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function buildOshcEmail(i: OshcInput): { subject: string; text: string; html: string; missing: string[] } {
  const missing: string[] = [];
  if (!i.provider) missing.push("seguradora");
  if (!i.start || !i.end) missing.push("datas da cobertura");
  if (!i.studentEmail) missing.push("e-mail do aluno");

  const prov = i.provider || "[PREENCHER]";
  const subject = `OSHC_${i.renew ? "(renew)" : "(new)"} - (${prov}) for (${i.kind}) (${i.studentName}) date (${dmy(i.start)}) to (${dmy(i.end)})`;

  const dep = (n: number) => i.dependents[n] || "NA";
  const text = [
    "Dear team,",
    "",
    "Could you please issue the OSHC for the client below according to information provided?",
    "",
    "OSHC provider",
    prov,
    "",
    "Visa Aplic:",
    i.studentName,
    "",
    "Student Email",
    i.studentEmail || "[PREENCHER]",
    "",
    "Duration",
    `(from ${dmy(i.start)} to ${dmy(i.end)})`,
    "",
    "Dependent 1",
    dep(0),
    "",
    "Dependent 2",
    dep(1),
    "",
    "Dependent 3",
    dep(2),
    "",
    "Counsellor Checklist:",
    "",
    "Is the payment done?",
    "",
    "Is the task “HC001 – Send Payment Confirmation to Finance Team” done?",
  ].join("\n");

  // Mesmo layout do modelo da Hello: tabela de duas colunas com bordas
  const td = "border:1px solid #000;padding:1px 6px;font-family:Arial,sans-serif;font-size:14px";
  const linha = (rotulo: string, valor: string, negrito = false) =>
    `<tr><td style="${td};font-weight:bold;width:180px">${esc(rotulo)}</td>` +
    `<td style="${td}${negrito ? ";font-weight:bold" : ""}">${esc(valor)}</td></tr>`;
  const p = (c: string) => `<p style="margin:0;font-family:Arial,sans-serif;font-size:14px">${c}</p>`;
  const vazio = p("<br>");
  const html = [
    p("Dear team,"), vazio,
    p("Could you please issue the OSHC for the client below according to information provided?"),
    `<table style="border-collapse:collapse;width:610px">`,
    linha("OSHC provider", prov),
    linha("Visa Aplic:", i.studentName),
    linha("Student Email", i.studentEmail || "[PREENCHER]"),
    linha("Duration", `(from ${dmy(i.start)} to ${dmy(i.end)})`, true),
    linha("Dependent 1", dep(0)),
    linha("Dependent 2", dep(1)),
    linha("Dependent 3", dep(2)),
    `</table>`,
    vazio,
    p("<b><u>Counsellor Checklist:</u></b>"), vazio,
    p("Is the payment done?"),
    p("Is the task “<i>HC001 – Send Payment Confirmation to Finance Team</i>” done?"),
  ].join("\n");

  return { subject, text, html, missing };
}
