import JSZip from "jszip";

/**
 * Preenche o contrato da Hello (templates/contract-hello-2026.docx).
 *
 * O modelo usa 10 caixas de texto flutuantes, não campos do Word. Cada caixa
 * existe duas vezes no XML: a versão moderna (mc:Choice) e a de compatibilidade
 * (mc:Fallback, VML) — as duas são preenchidas, senão Word antigo mostra vazio.
 *
 * A fonte de cada caixa é escolhida para o texto caber na largura dela: um
 * endereço longo diminui a letra em vez de sair cortado.
 */

export interface ContractData {
  fullName: string;        // nome completo, como no passaporte
  passportNumber: string;
  address: string;
  schools: string;
  courses: string;
  courseLength: string;
  city: string;
  state: string;
}

/** Ordem das caixas no documento → campo. Conferida contra o texto-guia de cada uma. */
// "remover": a caixa sai do documento. O modelo dividia o nome em duas caixas
// (nome + complemento); a Hello usa uma só, com o nome completo.
const CAIXAS: { campo: keyof ContractData | "remover"; guia?: string }[] = [
  { campo: "passportNumber" },              // 1: vazia, depois de "Passport number"
  { campo: "fullName", guia: "name" },      // 2: fim da 1ª linha
  { campo: "remover", guia: "Complement name" }, // 3: início da 2ª linha
  { campo: "address" },                     // 4: "resident at ___"
  { campo: "schools" },                     // 5
  { campo: "courses" },                     // 6
  { campo: "courseLength" },                // 7
  { campo: "state", guia: "state" },        // 8
  { campo: "city", guia: "City" },          // 9
  { campo: "fullName", guia: "Student name" }, // 10
];

// Larguras do Times-Roman (AFM padrão, unidades de 1/1000 em) — é a fonte do contrato
const TIMES: Record<string, number> = Object.fromEntries(
  (" !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~")
    .split("")
    .map((c, i) => [c, [250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541][i]])
);

/** Largura do texto em pontos, numa fonte de `pt` pontos. */
export function textWidthPt(text: string, pt: number): number {
  const semAcento = text.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return [...semAcento].reduce((s, c) => s + (TIMES[c] ?? 556), 0) / 1000 * pt;
}

const EMU_POR_PT = 12700;
const FONTE_MAX = 11;   // tamanho do corpo do contrato
const FONTE_MIN = 7;    // abaixo disso fica ilegível impresso

/** Maior fonte (passos de 0,5pt) em que o texto cabe na largura útil. */
export function fitFontPt(text: string, larguraUtilPt: number): number {
  for (let pt = FONTE_MAX; pt >= FONTE_MIN; pt -= 0.5) {
    if (textWidthPt(text, pt) <= larguraUtilPt) return pt;
  }
  return FONTE_MIN;
}

const FONTE_DUAS_LINHAS = 8; // abaixo disso, melhor quebrar em duas linhas do que encolher mais

export interface Layout { pt: number; linhas: string[] }

/**
 * Como o texto entra na caixa. Primeiro tenta uma linha, encolhendo até 8pt.
 * Se não couber, quebra em duas linhas no espaço mais próximo do meio, com a
 * maior fonte em que as duas caibam na largura E a altura da caixa comporte.
 * Só em último caso desce a 7pt numa linha.
 */
export function layoutText(text: string, larguraUtilPt: number, alturaUtilPt: number): Layout {
  for (let pt = FONTE_MAX; pt >= FONTE_DUAS_LINHAS; pt -= 0.5) {
    if (textWidthPt(text, pt) <= larguraUtilPt) return { pt, linhas: [text] };
  }
  const espacos = [...text.matchAll(/ /g)].map((m) => m.index!);
  if (espacos.length) {
    const meio = text.length / 2;
    const corte = espacos.reduce((a, b) => (Math.abs(b - meio) < Math.abs(a - meio) ? b : a));
    const linhas = [text.slice(0, corte), text.slice(corte + 1)];
    for (let pt = FONTE_MAX; pt >= FONTE_MIN; pt -= 0.5) {
      const cabeLargura = linhas.every((l) => textWidthPt(l, pt) <= larguraUtilPt);
      const cabeAltura = 2 * pt * 1.15 <= alturaUtilPt;
      if (cabeLargura && cabeAltura) return { pt, linhas };
    }
  }
  return { pt: FONTE_MIN, linhas: [text] };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Conteúdo de caixa de texto com uma linha só, sem respiro em cima e embaixo. */
function txbx(linhas: string[], pt: number): string {
  const sz = Math.round(pt * 2);
  return `<w:txbxContent><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr></w:pPr>`
    + linhas.map((l, i) => `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${esc(l)}</w:t></w:r>`).join("")
    + `</w:p></w:txbxContent>`;
}

export class ContractTemplateError extends Error {}

export interface FilledField { campo: string; texto: string; fontePt: number; larguraCm: number; linhas: string[] }

export async function fillContract(
  template: Uint8Array | ArrayBuffer,
  data: ContractData
): Promise<{ bytes: Uint8Array; fields: FilledField[] }> {
  const zip = await JSZip.loadAsync(template);
  const file = zip.file("word/document.xml");
  if (!file) throw new ContractTemplateError("O arquivo não é um .docx válido.");
  let xml = await file.async("string");

  const blocos = [...xml.matchAll(/<mc:AlternateContent>[\s\S]*?<\/mc:AlternateContent>/g)];
  if (blocos.length !== CAIXAS.length) {
    throw new ContractTemplateError(
      `O modelo do contrato mudou: esperava ${CAIXAS.length} caixas de texto e achei ${blocos.length}.`
    );
  }

  const valores: Record<string, string> = { ...data };

  const fields: FilledField[] = [];
  // De trás para frente, para os índices dos blocos anteriores não mudarem
  for (let i = blocos.length - 1; i >= 0; i--) {
    const { campo, guia } = CAIXAS[i];
    const bloco = blocos[i][0];

    if (guia) {
      // Cada versão da caixa (Choice e Fallback) precisa ter o texto-guia
      const versoes = [...bloco.matchAll(/<w:txbxContent>[\s\S]*?<\/w:txbxContent>/g)].map((v) =>
        [...v[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(""));
      if (versoes.length === 0 || versoes.some((t) => !t.includes(guia))) {
        throw new ContractTemplateError(`O modelo do contrato mudou: a caixa ${i + 1} deveria conter "${guia}".`);
      }
    }

    if (campo === "remover") {
      // Sai a caixa e os espaços em branco que o texto reservava para ela
      const depois = xml.slice(blocos[i].index! + bloco.length);
      const reservado = depois.replace(/^([\s\S]{0,3000}?<w:t[^>]*>) {10,}(<\/w:t>)/, "$1$2");
      xml = xml.slice(0, blocos[i].index!) + reservado;
      continue;
    }

    const texto = (valores[campo] ?? "").trim();
    const cx = Number(/<wp:extent cx="(\d+)"/.exec(bloco)?.[1] ?? 0);
    const lIns = Number(/lIns="(\d+)"/.exec(bloco)?.[1] ?? 91440);
    const rIns = Number(/rIns="(\d+)"/.exec(bloco)?.[1] ?? 91440);
    const cy = Number(/<wp:extent cx="\d+" cy="(\d+)"/.exec(bloco)?.[1] ?? 0);
    const util = (cx - lIns - rIns) / EMU_POR_PT;
    const { pt, linhas } = layoutText(texto || " ", util, cy / EMU_POR_PT);

    let novo = bloco.replace(/<w:txbxContent>[\s\S]*?<\/w:txbxContent>/g, txbx(linhas, pt));
    // Tira o respiro vertical para a linha caber na altura da caixa
    novo = novo.replace(/tIns="\d+"/g, 'tIns="0"').replace(/bIns="\d+"/g, 'bIns="0"')
      .replace(/<wps:bodyPr([^>]*?)anchor="t"/g, '<wps:bodyPr$1anchor="ctr"');

    xml = xml.slice(0, blocos[i].index!) + novo + xml.slice(blocos[i].index! + bloco.length);
    fields.unshift({ campo, texto, fontePt: pt, larguraCm: cx / 360000, linhas });
  }

  zip.file("word/document.xml", xml);
  const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return { bytes, fields };
}

