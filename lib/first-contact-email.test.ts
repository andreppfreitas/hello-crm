import { describe, it, expect } from "vitest";
import type { Lead } from "@/types";
import { buildFirstContactEmail, idiomaDoAluno } from "./first-contact-email";

const lead = (o: Partial<Lead> = {}) => ({ id: "l", fullName: "Ana", country: "Brazil", visaExpiryDate: "2027-03-19", ...o }) as Lead;

describe("primeiro contato", () => {
  it("pt com consultor e data do visto", () => {
    const { text, missing } = buildFirstContactEmail(lead(), "André Perez", "pt");
    expect(text).toContain("Me chamo André Perez e sou consultor da Hello Australia em Sydney.");
    expect(text).toContain("seu visto está vencendo em 19/03/2027, essa informação está correta?");
    expect(missing).toEqual([]);
  });

  it("es e en com a mesma data", () => {
    expect(buildFirstContactEmail(lead(), "André", "es").text).toContain("tu visa vence el 19/03/2027");
    expect(buildFirstContactEmail(lead(), "André", "en").text).toContain("your visa expires on 19/03/2027");
  });

  it("idioma pelo país do passaporte", () => {
    expect(idiomaDoAluno(lead())).toBe("pt");
    expect(idiomaDoAluno(lead({ country: "Colombia" }))).toBe("es");
    expect(idiomaDoAluno(lead({ country: "Japan" }))).toBe("en");
  });

  it("sem data do visto avisa", () => {
    const e = buildFirstContactEmail(lead({ visaExpiryDate: undefined }), "André", "pt");
    expect(e.text).toContain("vencendo em [DATA]");
    expect(e.missing.length).toBe(1);
  });
});
