import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { buildClosingEmail, initialFees, visaKind } from "./closing-email";
import { parseQuotationText } from "./quotation-parser";

const d = parseQuotationText(readFileSync(join(__dirname, "__fixtures__/1enrol-greenwich.txt"), "utf8"));

const cotacao = (over: Partial<Quotation> = {}): Quotation => ({
  id: "q", leadId: "l", number: "HA-1", packageName: "Cert IV", city: "Sydney", currency: "AUD",
  courses: d.courses, costGroups: d.costGroups, schedule: d.schedule, status: "sent",
  publicToken: "t", createdBy: "André", createdAt: "2026-12-17T00:00:00Z", updatedAt: "2026-12-17T00:00:00Z",
  studentLocation: "onshore", ...over,
});

const lead = (over: Partial<Lead> = {}): Lead => ({
  id: "l", fullName: "Felipe Monteiro Reginato Ferraz", phone: "", email: "", country: "Brazil",
  source: "Instagram", temperature: "warm", stage: "followup", assignedConsultant: "André", notes: "",
  tasks: [], contactHistory: [], payments: [], documents: [], notesList: [], stageHistory: [],
  stageChanges: [], visaChecklist: [], visaExpiryDate: "2027-01-11",
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", ...over,
} as Lead);

describe("taxas iniciais a partir da cotação real", () => {
  const { linhas, total } = initialFees(cotacao(), true);
  const desc = linhas.map((l) => l.descricao);

  it("pega a entrada do curso e cada taxa do visto separada", () => {
    expect(desc[0]).toBe("Entrada do curso (Certificate IV in Kitchen Management)");
    expect(desc).toContain("Taxa do visto");
    expect(desc).toContain("Taxa adicional do visto (subsequent applicant)");
    expect(desc).toContain("Taxa administrativa Hello");
    expect(desc).toContain("Seguro OSHC");
  });

  it("usa a data do primeiro pagamento em todas as linhas", () => {
    expect(new Set(linhas.map((l) => l.data))).toEqual(new Set(["2026-08-15"]));
  });

  it("soma entrada + visto + taxa Hello + seguro, sem as mensalidades da escola", () => {
    // 2.625 + 3.244,80 + 2.000 + 1.328
    expect(total).toBe(9197.8);
  });
});

describe("e-mail montado", () => {
  const e = buildClosingEmail(lead(), cotacao());

  it("troca o nome pelo primeiro nome do aluno", () => {
    expect(e.text).toContain("Hello Felipe, tudo bem?");
    expect(e.text).not.toContain("Renato");
  });

  it("lista os pagamentos no formato do modelo", () => {
    expect(e.text).toContain("15/08  Entrada do curso (Certificate IV in Kitchen Management): $ 2,625");
    expect(e.text).toContain("15/08  Taxa adicional do visto (subsequent applicant): $ 700");
    expect(e.text).toContain("15/08  Seguro OSHC: $ 1,328");
  });

  it("põe o total na linha da referência", () => {
    expect(e.text).toContain("Referência: Seu nome Valor: AUD $ 9,197.80");
  });

  it("escreve o vencimento do visto e o tipo", () => {
    expect(e.text).toContain("SEU VISTO EXPIRA EM 11/01/2027 e seu novo visto será um visto de SINGLE.");
    expect(e.html).toContain("<b>SEU VISTO EXPIRA EM 11/01/2027");
  });

  it("mantém o restante do modelo da Hello", () => {
    for (const trecho of ["Leia com ATENÇÃO", "BSB: 064001", "Acc #: 10730728", "NexPay",
      "Em até 48 hrs nosso departamento", "3. Seus Prazos", "immi.homeaffairs.gov.au"]) {
      expect(e.text).toContain(trecho);
    }
    expect(e.missing).toEqual([]);
  });
});

describe("variações", () => {
  it("casal e família mudam o tipo do visto", () => {
    expect(visaKind(lead({ groupId: "g", groupType: "couple" }))).toBe("COUPLE");
    expect(visaKind(lead({ groupId: "g", groupType: "family" }))).toBe("FAMILY");
    expect(visaKind(lead())).toBe("SINGLE");
  });

  it("sem vencimento cadastrado, marca para preencher e avisa", () => {
    const e = buildClosingEmail(lead({ visaExpiryDate: undefined }), cotacao());
    expect(e.text).toContain("SEU VISTO EXPIRA EM [PREENCHER: DATA]");
    expect(e.missing.join()).toMatch(/vencimento/);
  });

  it("offshore não fala em visto vencendo e conta prazos até o início do curso", () => {
    const e = buildClosingEmail(lead({ isOffshore: true }), cotacao({ studentLocation: "offshore" }));
    expect(e.text).not.toContain("SEU VISTO EXPIRA");
    expect(e.text).toContain("antes da data de início do seu curso");
    expect(e.text).toContain("Taxa administrativa Hello:");
  });

  it("cotação sem cronograma avisa que falta a entrada", () => {
    const e = buildClosingEmail(lead(), cotacao({ schedule: [] }));
    expect(e.missing.join()).toMatch(/entrada do curso/);
  });
});

describe("segurança do HTML", () => {
  it("texto vindo do CRM não vira tag nem atributo", () => {
    const malicioso = 'https://x.com" onmouseover="alert(1)';
    const e = buildClosingEmail(
      lead({ fullName: '<img src=x onerror=alert(1)> Ze' }),
      cotacao({ courses: [{ ...d.courses[0], course: malicioso }] })
    );
    expect(e.html).not.toMatch(/<img|onerror=|onmouseover="/);
    expect(e.html).toContain("&lt;img");
    expect(e.html.match(/<a /g)).toHaveLength(1); // só o link da imigração
  });
});

describe("taxa onshore do governo", () => {
  it("entra no e-mail e na soma", () => {
    const grupos = d.costGroups.map((g) => /visto/i.test(g.title)
      ? { ...g, lines: [...g.lines, { label: "Onshore Application Fee (Subclass 500 - July 2025)", amount: 1500 }] }
      : g);
    const e = buildClosingEmail(lead(), cotacao({ costGroups: grupos }));
    expect(e.text).toContain("15/08  Taxa de aplicação onshore: $ 1,500");
    expect(e.total).toBe(10697.8);
  });
});

describe("espaçamento", () => {
  const e = buildClosingEmail(lead(), cotacao());
  it("tem linha em branco entre os parágrafos, no texto e no HTML", () => {
    expect(e.text).toContain("prestação de serviços.\n\nVocê irá receber");
    expect(e.text).toContain("Nome: Hello Australia Pty Ltd\n\nBSB: 064001\nAcc #: 10730728");
    expect(e.text).not.toMatch(/\n{3,}/);
    expect(e.html).toContain("<br></p>");
  });
});
