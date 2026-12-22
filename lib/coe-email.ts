import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { billableEnrollments } from "./commission";

/** E-mail ao aluno quando a escola emite o CoE (etapa "CoE Issued"). */

export interface CoeInput {
  firstName: string;
  course: string;
  school: string;
  /** Novo CoE para complemento de curso (texto "seu novo COE para o complemento do curso"). */
  complemento: boolean;
}

export function suggestCoe(lead: Lead, q?: Quotation): CoeInput {
  const fechadas = billableEnrollments(lead);
  const m = fechadas.length ? fechadas : (lead.enrollments ?? []).filter((e) => e.course?.trim());
  const course = m.map((e) => e.course?.trim()).filter(Boolean).join(" + ")
    || (q?.courses.map((c) => c.course).filter(Boolean).join(" + ") ?? "");
  const school = [...new Set(m.map((e) => e.school?.trim()).filter(Boolean))].join(" + ")
    || [...new Set(q?.courses.map((c) => c.school).filter(Boolean) ?? [])].join(" + ");
  return { firstName: lead.fullName.trim().split(/\s+/)[0] ?? "", course, school, complemento: false };
}

export function buildCoeEmail(i: CoeInput): { text: string; missing: string[] } {
  const missing: string[] = [];
  if (!i.course) missing.push("curso");
  if (!i.school) missing.push("instituição");
  const curso = i.course || "[CURSO]";
  const escola = i.school || "[INSTITUIÇÃO]";
  const frase = i.complemento
    ? `Recebemos o seu novo COE para o complemento do curso de ${curso} na ${escola}.`
    : `Recebemos o seu COE para o curso de ${curso} na ${escola}.`;
  const text = [
    `Hello, ${i.firstName || "[NOME]"}!`,
    "",
    frase,
    "",
    "Você poderia, por favor, conferir se todos os detalhes estão corretos?",
    "",
    "Também estou copiando nosso time de vistos para atualizar os documentos da sua aplicação, se for preciso.",
    "",
    "Se você tiver qualquer dúvida eu e o time da Hello podemos te ajudar.",
    "Kind Regards,",
  ].join("\n");
  return { text, missing };
}
