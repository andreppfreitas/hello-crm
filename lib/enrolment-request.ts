import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { sortedSchedule } from "./quotation";

/** Pedido de matrícula ao time operacional (o "Hello Lucia, could you please request…"). */

export interface EnrolmentInput {
  recipient: string;
  quoteUrl: string;
  quoteNumber: string;
  name: string;
  email: string;
  marital: string;
  mobile: string;
  auAddress: string;
  homeAddress: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyEmail: string;
  specialNeeds: string;
  paymentPlan: string;
  notes: string;
}

/** Campos que, vazios, aparecem no aviso (os outros podem ficar em branco sem problema). */
export const IMPORTANTES: [keyof EnrolmentInput, string][] = [
  ["quoteUrl", "link da cotação no 1Enrol"],
  ["email", "e-mail"],
  ["mobile", "telefone"],
  ["auAddress", "endereço na Austrália"],
  ["homeAddress", "endereço no Brasil"],
  ["emergencyName", "contato de emergência"],
  ["emergencyPhone", "telefone de emergência"],
];

const dmy = (iso: string) => iso.split("-").reverse().join("/");

/** Parcelas da escola, uma por linha: "15/08/2026 – Tuition Fee: AUD 2,625.00". */
export function paymentPlanFrom(q?: Quotation): string {
  if (!q) return "";
  const escolas = q.courses.map((c) => c.school?.toLowerCase().split(" ")[0]).filter(Boolean) as string[];
  return sortedSchedule(q.schedule)
    .filter((p) => !/visa|visto|oshc|health|seguro|others?|admin/i.test(`${p.description} ${p.payee ?? ""}`)
      || escolas.some((e) => p.payee?.toLowerCase().includes(e)))
    .map((p) => `${p.dueDate ? dmy(p.dueDate) : "?"} – ${p.description}: AUD ${p.amount.toLocaleString("en-AU", { minimumFractionDigits: 2 })}`)
    .join("\n");
}

export function suggestEnrolment(lead: Lead, q?: Quotation): EnrolmentInput {
  const casal = lead.groupId && lead.groupType ? "Married / De facto" : "Single";
  return {
    recipient: "",
    quoteUrl: q?.enrolUrl ?? "",
    quoteNumber: q?.sourceNumber ?? "",
    name: (lead.passportFullName || lead.fullName).trim(),
    email: lead.email?.trim() ?? "",
    marital: lead.maritalStatus || casal,
    mobile: lead.phone?.trim() ?? "",
    auAddress: lead.residentialAddress ?? "",
    homeAddress: lead.homeAddress ?? "",
    emergencyName: lead.emergencyContactName ?? "",
    emergencyPhone: lead.emergencyContactPhone ?? "",
    emergencyEmail: lead.emergencyContactEmail ?? "",
    specialNeeds: lead.specialNeeds || "N",
    paymentPlan: paymentPlanFrom(q),
    notes: "",
  };
}

export function buildEnrolmentEmail(i: EnrolmentInput): { text: string; missing: string[] } {
  const missing = IMPORTANTES.filter(([k]) => !i[k].trim()).map(([, r]) => r);
  const v = (s: string) => s.trim();
  const cotacao = [v(i.quoteUrl), v(i.quoteNumber) && `(nº ${v(i.quoteNumber)})`].filter(Boolean).join(" ");

  const text = [
    `Hello ${v(i.recipient)},`.replace(" ,", ","),
    "",
    `Could you please request the following enrolment for ${v(i.name)}?`,
    "",
    `QUOTE NUMBER: ${cotacao}`,
    "",
    `NAME: ${v(i.name)}`,
    `E-MAIL: ${v(i.email)}`,
    `MARTIAL STATUS: ${v(i.marital)}`,
    `MOBILE NUMBER: ${v(i.mobile)}`,
    `AUSTRALIAN ADDRESS: ${v(i.auAddress)}`,
    `HOME COUNTRY ADDRESS: ${v(i.homeAddress)}`,
    `EMERGENCY CONTACT NAME: ${v(i.emergencyName)}`,
    `EMERGENCY CONTACT PHONE NUMBER: ${v(i.emergencyPhone)}`,
    `EMERGENCY CONTACT E-MAIL: ${v(i.emergencyEmail)}`,
    `DOES THE STUDENT HAS ANY SPECIAL NEEDS EDUCATION REQUIREMENT? ${v(i.specialNeeds)}`,
    "",
    "1. Passport*",
    "2. Current and Past Visas Visa *for onshore students*",
    "3. OSHC *for onshore students or anyone in a student visa*",
    "4. English Certificate (mandatory for Unis)",
    "5. Certificates of studies, original and translated (mandatory for Unis).”",
    "6. Statement of Purpose (mandatory for unis)",
    "",
    "PAYMENT PLAN:",
    v(i.paymentPlan),
    "",
    "Additional notes:",
    v(i.notes),
  ].join("\n").replace(/: \n/g, ":\n").replace(/\n{3,}/g, "\n\n");

  return { text: text.trimEnd(), missing };
}
