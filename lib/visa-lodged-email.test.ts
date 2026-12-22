import { describe, it, expect } from "vitest";
import type { Lead } from "@/types";
import { buildVisaLodgedEmail } from "./visa-lodged-email";

describe("e-mail de visto aplicado", () => {
  const e = buildVisaLodgedEmail({ fullName: "Renato Vianna do Valle Junior" } as Lead);
  it("saúda pelo primeiro nome e tem todos os blocos", () => {
    expect(e.text.startsWith("Hello, Renato!\n\nEsperamos que esteja bem.")).toBe(true);
    for (const t of ["Exame médico e documentos adicionais:", "Atenção ao seu email:", "Aulas, progresso acadêmico e pagamentos:", "OSHC:", "Restrição de viagem:", "Bridging Visa B"]) {
      expect(e.text).toContain(t);
    }
  });
  it("títulos em negrito no HTML", () => {
    expect(e.html).toContain("<b>Restrição de viagem:</b>");
  });
});
