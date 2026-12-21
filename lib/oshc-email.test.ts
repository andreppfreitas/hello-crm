import { describe, it, expect } from "vitest";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { buildOshcEmail, suggestOshc } from "./oshc-email";

const lead = (o: Partial<Lead> = {}) => ({ id: "l1", fullName: "Renato Vianna do Valle Junior", email: "aluno@example.com", ...o }) as Lead;
const q = {
  studentLocation: "onshore",
  courses: [
    { startDate: "2027-03-19", endDate: "2028-01-20", durationLabel: "" },
    { startDate: "2028-02-01", endDate: "2029-04-23", durationLabel: "" },
  ],
  costGroups: [{ title: "Seguro Saúde", brandName: "Bupa", lines: [{ label: "BUPA OSHC - Single Cover", amount: 1328 }] }],
} as unknown as Quotation;

describe("pedido de OSHC", () => {
  it("monta o assunto no padrão da Hello", () => {
    const e = buildOshcEmail(suggestOshc(lead(), q, []));
    expect(e.subject).toBe("OSHC_(renew) - (BUPA) for (single) (Renato Vianna do Valle Junior) date (19/03/2027) to (23/04/2029)");
    expect(e.missing).toEqual([]);
  });

  it("corpo com seguradora, nome, e-mail, período e dependentes NA", () => {
    const { text } = buildOshcEmail(suggestOshc(lead(), q, []));
    expect(text).toContain("OSHC provider\nBUPA");
    expect(text).toContain("Visa Aplic:\nRenato Vianna do Valle Junior");
    expect(text).toContain("Student Email\naluno@example.com");
    expect(text).toContain("(from 19/03/2027 to 23/04/2029)");
    expect(text).toContain("Dependent 1\nNA");
    expect(text).toContain("HC001 – Send Payment Confirmation to Finance Team");
  });

  it("casal: tipo couple e parceiro como dependente", () => {
    const l = lead({ groupId: "g", groupType: "couple" });
    const parceira = lead({ id: "l2", fullName: "Maria Souza", groupId: "g" });
    const i = suggestOshc(l, q, [l, parceira]);
    const e = buildOshcEmail(i);
    expect(e.subject).toContain("for (couple)");
    expect(e.text).toContain("Dependent 1\nMaria Souza");
  });

  it("vindo de fora vira (new); sem cotação marca o que falta", () => {
    const e = buildOshcEmail(suggestOshc(lead({ isOffshore: true }), undefined, []));
    expect(e.subject).toMatch(/^OSHC_\(new\)/);
    expect(e.missing).toEqual(["seguradora", "datas da cobertura"]);
  });
});

describe("layout em tabela", () => {
  it("tabela com rótulo em negrito e período em negrito", () => {
    const { html } = buildOshcEmail(suggestOshc(lead(), q, []));
    expect(html.match(/<tr>/g)).toHaveLength(7);
    expect(html).toContain("font-weight:bold;width:180px\">OSHC provider</td>");
    expect(html).toMatch(/font-weight:bold">\(from 19\/03\/2027 to 23\/04\/2029\)<\/td>/);
    expect(html).toContain("<b><u>Counsellor Checklist:</u></b>");
  });

  it("escapa o que vem do cadastro", () => {
    const { html } = buildOshcEmail(suggestOshc(lead({ fullName: "<img src=x onerror=alert(1)>" }), q, []));
    expect(html).not.toContain("<img");
  });
});
