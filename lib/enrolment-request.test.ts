import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { buildEnrolmentEmail, paymentPlanFrom, suggestEnrolment } from "./enrolment-request";
import { parseQuotationText } from "./quotation-parser";

const d = parseQuotationText(readFileSync(join(__dirname, "__fixtures__/1enrol-greenwich.txt"), "utf8"));
const q = { ...d, sourceNumber: "226601", enrolUrl: "https://app.1enrol.com/#/quote/abc/edit" } as unknown as Quotation;
const lead = {
  id: "l", fullName: "Enrico Alexandre Falcone", email: "aluno@example.com", phone: "+61 400 000 000",
  residentialAddress: "20/184 Radford Road, Manly West QLD 4179",
} as Lead;

describe("pedido de matrícula", () => {
  const i = { ...suggestEnrolment(lead, q), recipient: "Lucia" };
  const e = buildEnrolmentEmail(i);

  it("preenche o que o aluno já tem", () => {
    expect(e.text).toContain("Hello Lucia,");
    expect(e.text).toContain("request the following enrolment for Enrico Alexandre Falcone?");
    expect(e.text).toContain("QUOTE NUMBER: https://app.1enrol.com/#/quote/abc/edit (nº 226601)");
    expect(e.text).toContain("MARTIAL STATUS: Single");
    expect(e.text).toContain("AUSTRALIAN ADDRESS: 20/184 Radford Road, Manly West QLD 4179");
    expect(e.text).toContain("SPECIAL NEEDS EDUCATION REQUIREMENT? N");
  });

  it("o que falta fica em branco, sem erro, e vai para o aviso", () => {
    expect(e.text).toContain("HOME COUNTRY ADDRESS:\n");
    expect(e.missing).toEqual(["endereço no Brasil", "contato de emergência", "telefone de emergência"]);
  });

  it("payment plan só com as parcelas da escola", () => {
    const plano = paymentPlanFrom(q);
    expect(plano).toMatch(/^\d{2}\/\d{2}\/\d{4} – /);
    expect(plano).not.toMatch(/visa|oshc|admin/i);
    expect(e.text).toContain(`PAYMENT PLAN:\n${plano}`);
  });

  it("casal sai como Married / De facto", () => {
    expect(suggestEnrolment({ ...lead, groupId: "g", groupType: "couple" } as Lead, q).marital).toBe("Married / De facto");
  });
});
