import { describe, it, expect } from "vitest";
import type { Lead } from "@/types";
import { buildVisaGrantedEmail } from "./visa-granted-email";

describe("e-mail de visto aprovado", () => {
  const e = buildVisaGrantedEmail({ fullName: "Renato Vianna" } as Lead);
  it("troca o XXXX pelo primeiro nome", () => {
    expect(e.text.startsWith("Parabéns pelo visto aprovado, Renato!😃")).toBe(true);
    expect(e.text).not.toContain("XXXX");
  });
  it("tem o #HelloFriends, a frase corrigida e os links", () => {
    expect(e.text).toContain("Envie-me os dados dele que eu entro em contato!");
    expect(e.html).toContain('<a href="https://www.facebook.com/HelloAustralia/">Facebook Hello</a>');
    expect(e.html).toContain("<b>#HelloFriends</b>");
  });
});
