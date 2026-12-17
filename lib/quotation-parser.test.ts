import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseQuotationText } from "./quotation-parser";


describe("taxa onshore", () => {
  const base = readFileSync(join(__dirname, "__fixtures__/1enrol-greenwich.txt"), "utf8");
  const visto = (d: ReturnType<typeof parseQuotationText>) => d.costGroups.find((g) => /visto/i.test(g.title))!;

  it("lê a taxa onshore numa linha só", () => {
    const txt = base.replace("Total Visto: AUD$3,244.80",
      "Onshore Application Fee (Subclass 500) 1 AUD 1,500.00 1,500.00\nTotal Visto: AUD$4,744.80");
    const l = visto(parseQuotationText(txt)).lines.at(-1)!;
    expect(l).toMatchObject({ label: "Onshore Application Fee (Subclass 500)", amount: 1500 });
  });

  it("junta a taxa onshore quando o PDF quebra o nome em duas linhas", () => {
    const txt = base.replace("Total Visto: AUD$3,244.80",
      "Onshore Application Fee (Subclass 500 -\nJuly 2025) 1 AUD 1,500.00 1,500.00\nTotal Visto: AUD$4,744.80");
    const d = parseQuotationText(txt);
    expect(visto(d).lines.at(-1)).toMatchObject({ label: "Onshore Application Fee (Subclass 500 - July 2025)", amount: 1500 });
    expect(d.unresolved.join()).not.toMatch(/Visto/);
  });

  it("nome quebrado sem número na 2ª linha também junta", () => {
    const txt = base.replace("Total Visto: AUD$3,244.80",
      "Onshore Application Fee\n1 AUD 1,500.00 1,500.00\nTotal Visto: AUD$4,744.80");
    expect(visto(parseQuotationText(txt)).lines.at(-1)).toMatchObject({ label: "Onshore Application Fee", amount: 1500 });
  });
});
