import { describe, it, expect } from "vitest";
import type { Lead } from "@/types";
import { buildCoeEmail, suggestCoe } from "./coe-email";

const lead = { id: "l", fullName: "Isabela Rocha Lima", enrollments: [
  { id: "e", course: "Certificate IV in Ageing Support", school: "Greenwich", status: "enrolled" },
] } as unknown as Lead;

describe("e-mail do CoE", () => {
  it("usa primeiro nome, curso e escola do aluno", () => {
    const i = suggestCoe(lead);
    expect(i).toMatchObject({ firstName: "Isabela", course: "Certificate IV in Ageing Support", school: "Greenwich" });
    expect(buildCoeEmail(i).text).toContain("Hello, Isabela!\n\nRecebemos o seu COE para o curso de Certificate IV in Ageing Support na Greenwich.");
  });

  it("complemento usa a frase do modelo", () => {
    const { text } = buildCoeEmail({ ...suggestCoe(lead), complemento: true });
    expect(text).toContain("Recebemos o seu novo COE para o complemento do curso de Certificate IV in Ageing Support na Greenwich.");
  });

  it("sem curso marca o que falta", () => {
    const e = buildCoeEmail({ firstName: "Ana", course: "", school: "", complemento: false });
    expect(e.missing).toEqual(["curso", "instituição"]);
  });
});
