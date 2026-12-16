import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { fillContract, fitFontPt, textWidthPt, ContractTemplateError, type ContractData } from "./contract";

const MODELO = readFileSync(join(__dirname, "../templates/contract-hello-2026.docx"));

const dados: ContractData = {
  fullName: "Julia Braga Mecene",
  passportNumber: "GA123456",
  address: "12/34 Smith Street, Bondi Junction NSW 2022",
  schools: "Greenwich English College",
  courses: "Certificate IV in Kitchen Management",
  courseLength: "88 weeks",
  city: "Sydney",
  state: "NSW",
};

async function xmlDe(bytes: Uint8Array) {
  return (await JSZip.loadAsync(bytes)).file("word/document.xml")!.async("string");
}

describe("contrato preenchido a partir do modelo real", () => {
  it("põe cada informação na caixa certa", async () => {
    const { fields } = await fillContract(MODELO, dados);
    const por = Object.fromEntries(fields.map((f) => [f.campo, f.texto]));
    expect(por).toMatchObject({
      passportNumber: "GA123456",
      address: "12/34 Smith Street, Bondi Junction NSW 2022",
      schools: "Greenwich English College",
      courses: "Certificate IV in Kitchen Management",
      courseLength: "88 weeks",
      state: "NSW",
      city: "Sydney",
      fullName: "Julia Braga Mecene",
    });
  });

  it("tira a caixa de complemento e o buraco que ela deixava", async () => {
    const xml = await xmlDe((await fillContract(MODELO, dados)).bytes);
    expect(xml.match(/<mc:AlternateContent>/g)).toHaveLength(9);
    const antes = xml.slice(0, xml.indexOf("Contractee"));
    expect(antes).not.toMatch(/<w:t[^>]*> {10,}<\/w:t>\s*(<\/w:r>)?[\s\S]{0,400}$/);
  });

  it("preenche as duas versões de cada caixa (Word moderno e compatibilidade)", async () => {
    const xml = await xmlDe((await fillContract(MODELO, dados)).bytes);
    expect(xml.match(/GA123456/g)).toHaveLength(2);
    // nome completo no início e na assinatura, em cada versão
    expect(xml.match(/Julia Braga Mecene/g)).toHaveLength(4);
  });

  it("não sobra nenhum texto-guia do modelo", async () => {
    const xml = await xmlDe((await fillContract(MODELO, dados)).bytes);
    const textos = [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
    for (const guia of ["name", "Complement ", "state", "City ", "Student name"]) {
      expect(textos, `sobrou "${guia}"`).not.toContain(guia);
    }
  });

  it("mantém o resto do contrato intacto", async () => {
    const original = await xmlDe(MODELO);
    const preenchido = await xmlDe((await fillContract(MODELO, dados)).bytes);
    // fora as caixas e o espaço reservado da caixa removida, nada muda
    const fora = (x: string) => x
      .replace(/<mc:AlternateContent>[\s\S]*?<\/mc:AlternateContent>/g, "")
      .replace(/(<w:t[^>]*>) {10,}(<\/w:t>)/g, "$1$2");
    expect(fora(preenchido)).toBe(fora(original));
  });

  const cabe = (fields: Awaited<ReturnType<typeof fillContract>>["fields"]) => {
    for (const f of fields) {
      const utilPt = (f.larguraCm * 360000 - 2 * 91440) / 12700;
      for (const l of f.linhas) {
        expect(textWidthPt(l, f.fontePt), `${f.campo} estoura: "${l}"`).toBeLessThanOrEqual(utilPt + 0.01);
      }
    }
  };

  it("todo texto cabe na largura da sua caixa", async () => {
    cabe((await fillContract(MODELO, dados)).fields);
  });

  it.each([
    "Maria Eduarda Fernandes de Albuquerque",
    "Ana Carolina Vasconcelos Bittencourt dos Santos Oliveira",
    "Pedro Henrique Cavalcanti de Albuquerque Monteiro Rodrigues Filho",
  ])("nome grande (%s) não sai cortado", async (fullName) => {
    const { fields } = await fillContract(MODELO, {
      ...dados, fullName, address: "Unit 1205, 88 Christie Street, St Leonards, New South Wales 2065, Australia",
    });
    cabe(fields);
    for (const f of fields) expect(f.fontePt, `${f.campo} ilegível`).toBeGreaterThanOrEqual(7);
    // nenhuma letra some: o texto das linhas é o texto inteiro
    for (const f of fields) expect(f.linhas.join(" ")).toBe(f.texto);
  });

  it("NSW cabe na caixa estreita do state sem encolher a letra", async () => {
    const { fields } = await fillContract(MODELO, dados);
    expect(fields.find((f) => f.campo === "state")!.fontePt).toBe(11);
  });

  it("escapa caracteres especiais em vez de corromper o .docx", async () => {
    const { bytes } = await fillContract(MODELO, { ...dados, address: 'Unit 3 & 4 <rear> "A"' });
    const xml = await xmlDe(bytes);
    expect(xml).toContain("Unit 3 &amp; 4 &lt;rear&gt; &quot;A&quot;");
  });

  it("recusa um modelo diferente em vez de preencher a caixa errada", async () => {
    const zip = await JSZip.loadAsync(MODELO);
    const xml = await zip.file("word/document.xml")!.async("string");
    zip.file("word/document.xml", xml.replace(">Complement </w:t>", ">Outra coisa </w:t>"));
    const alterado = await zip.generateAsync({ type: "uint8array" });
    await expect(fillContract(alterado, dados)).rejects.toBeInstanceOf(ContractTemplateError);
  });
});

describe("tamanho da fonte", () => {
  it("usa 11pt quando cabe", () => {
    expect(fitFontPt("Sydney", 100)).toBe(11);
  });
  it("diminui para caber", () => {
    const pt = fitFontPt("Uma frase bem comprida que não cabe", 120);
    expect(pt).toBeLessThan(11);
    expect(textWidthPt("Uma frase bem comprida que não cabe", pt)).toBeLessThanOrEqual(120);
  });
  it("não desce abaixo de 7pt", () => {
    expect(fitFontPt("x".repeat(500), 50)).toBe(7);
  });
});

