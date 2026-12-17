import type { Lead } from "@/types";
import type { Quotation } from "@/types/quotation";
import { computeTotals, sortedSchedule } from "./quotation";

/**
 * E-mail "Leia com ATENÇÃO" que vai para o aluno quando ele fecha a cotação.
 *
 * O texto é o modelo da Hello, intocado. Só mudam: nome, as taxas iniciais
 * (as que liberam a aplicação do visto), o total a transferir, o vencimento
 * do visto atual e o tipo do novo visto (single, couple, family).
 * As mensalidades seguintes são só da escola e não entram no e-mail.
 */

export interface ClosingEmail {
  text: string;
  html: string;
  /** Total das taxas iniciais — o "Valor" da transferência. */
  total: number;
  /** Dados que faltaram e viraram marcação [PREENCHER] no texto. */
  missing: string[];
}

interface Linha { data: string; descricao: string; valores: number[] }

const COURSE_RE = /tuition|material|enrol|course|curso|matr[íi]cula/i;

const ddmm = (iso: string) => { const [, m, d] = iso.split("-"); return `${d}/${m}`; };
const dmy = (iso: string) => iso.split("-").reverse().join("/");

/** "$ 1,000" — com centavos só quando existem, como no modelo. */
function dolar(n: number): string {
  const inteiro = Math.abs(n - Math.round(n)) < 0.005;
  return `$ ${n.toLocaleString("en-AU", { minimumFractionDigits: inteiro ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** Nome da taxa de visto em português, mantendo o que o aluno reconhece. */
function rotuloVisto(label: string, onshore: boolean): string {
  if (/onshore/i.test(label)) return "Taxa de aplicação onshore";
  if (/subsequent/i.test(label)) return "Taxa adicional do visto (subsequent applicant)";
  if (/surcharge|card/i.test(label)) return "Taxa do cartão de crédito (pagamento do visto)";
  if (/visa|visto|subclass/i.test(label)) return "Taxa do visto";
  return label;
}

function rotuloGrupo(title: string, label: string, onshore: boolean): string {
  if (/seguro|health|oshc/i.test(`${title} ${label}`)) return "Seguro OSHC";
  if (/onshore/i.test(label)) return "Taxa de aplicação onshore";
  if (/admin|hello/i.test(label)) return "Taxa administrativa Hello";
  return label;
}

/** Monta as linhas iniciais: entrada do curso + cada taxa de visto/seguro/aplicação. */
export function initialFees(q: Quotation, onshore: boolean): { linhas: Linha[]; total: number } {
  const t = computeTotals(q);
  const data = t.upfrontDate ?? "";
  const linhas: Linha[] = [];

  // Entrada do curso: o que vence na primeira data e vai para a escola
  const entradas = sortedSchedule(q.schedule)
    .filter((p) => p.dueDate === data && (COURSE_RE.test(p.description) ||
      q.courses.some((c) => c.school && p.payee?.toLowerCase().includes(c.school.toLowerCase().split(" ")[0]))))
    .map((p) => p.amount);
  if (entradas.length) {
    const curso = q.courses[0]?.course;
    linhas.push({ data, descricao: `Entrada do curso${curso ? ` (${curso})` : ""}`, valores: entradas });
  }

  // Taxas fora do curso, linha a linha — a "subsequent" aparece separada
  for (const g of q.costGroups) {
    const ehVisto = /visto|visa/i.test(g.title);
    for (const l of g.lines) {
      if (!l.amount) continue;
      linhas.push({
        data,
        descricao: ehVisto ? rotuloVisto(l.label, onshore) : rotuloGrupo(g.title, l.label, onshore),
        valores: [l.amount],
      });
    }
  }

  const total = linhas.reduce((s, l) => s + l.valores.reduce((a, b) => a + b, 0), 0);
  return { linhas, total: Math.round(total * 100) / 100 };
}

export function visaKind(lead: Lead): "SINGLE" | "COUPLE" | "FAMILY" {
  if (!lead.groupId) return "SINGLE";
  return lead.groupType === "family" ? "FAMILY" : "COUPLE";
}

export function buildClosingEmail(lead: Lead, q: Quotation): ClosingEmail {
  const missing: string[] = [];
  const onshore = q.studentLocation ? q.studentLocation === "onshore" : !lead.isOffshore;
  const nome = lead.fullName.trim().split(/\s+/)[0] || "[PREENCHER: NOME]";
  const { linhas, total } = initialFees(q, onshore);

  if (!linhas.length) missing.push("taxas iniciais (a cotação não tem cronograma nem custos)");
  if (!linhas.some((l) => l.descricao.startsWith("Entrada do curso")))
    missing.push("entrada do curso (nenhum pagamento à escola na primeira data do cronograma)");

  const pagamentos = linhas.map((l) => {
    const dia = l.data ? ddmm(l.data) : "[DATA]";
    return `${dia}  ${l.descricao}: ${l.valores.map(dolar).join(" + ")}`;
  });

  let fraseVisto: string;
  if (onshore) {
    if (lead.visaExpiryDate) {
      fraseVisto = `SEU VISTO EXPIRA EM ${dmy(lead.visaExpiryDate)} e seu novo visto será um visto de ${visaKind(lead)}.`;
    } else {
      missing.push("data de vencimento do visto atual");
      fraseVisto = `SEU VISTO EXPIRA EM [PREENCHER: DATA] e seu novo visto será um visto de ${visaKind(lead)}.`;
    }
  } else {
    // Vindo de fora: não há visto australiano vencendo
    fraseVisto = `Seu novo visto será um visto de ${visaKind(lead)}.`;
  }

  // Prazos: quem está aqui corre contra o vencimento; quem vem, contra o início do curso
  const marco = onshore ? "antes do seu visto vencer" : "antes da data de início do seu curso";

  const blocos: (string | { b: string })[] = [
    { b: "Leia com ATENÇÃO" },
    "",
    `Hello ${nome}, tudo bem?`,
    "",
    "Obrigado por escolher a Hello Australia como sua agência!",
    "",
    "Agora estamos chegando na fase final do seu processo para aplicação de visto. 😊",
    "",
    "Encaminho em anexo sua Carta de Oferta (Letter of Offer) que é seu contrato com a escola, então é muito importante que você confira este documento com atenção com relação aos pagamentos, bem como as regras e condições da escola, como política de cancelamento.",
    "",
    "",
    "Também estou enviando em anexo nosso orçamento atualizado incluindo os valores do visto e seguro de saúde, e nosso contrato de prestação de serviços.",
    "",
    "Você irá receber estes documentos através do Hello Sign para assinar eletronicamente. Favor realizar a assinatura assim que possível pois sem estes documentos a escola não irá emitir se COE (confirmation of enrolment).",
    "",
    "Seguem os próximos passos:",
    "",
    { b: "1. Pagamentos" },
    "",
    ...pagamentos,
    "",
    "Para darmos sequência no seu processo, você deve providenciar o pagamento da entrada. Você pode transferir para nossa conta do Commonwealth, colocando seu nome como referência, ou se preferir vir até a agência com seu cartão do banco, dinheiro:",
    "",
    "Nome: Hello Australia Pty Ltd",
    "",
    "BSB: 064001",
    "Acc #: 10730728",
    `Referência: Seu nome Valor: AUD ${dolar(total)}`,
    "",
    "Assim que for realizado o pagamento, favor enviar o comprovante para mim. Seu processo dependerá dos pagamentos então envie assim que possível.",
    "",
    "Caso prefira pagar através de conta no Brasil por favor me informe para criarmos uma fatura através da ferramenta NexPay.",
    "",
    "(A nossa quote é apenas indicativa. O valor da Universidade está sujeito a reajuste anual e o valor a ser pago leva em consideração a quantidade de matérias em que você se matricula. Além disso, fique atento às datas informadas pelo seu portal do aluno, pois elas são as oficiais.",
    "",
    "Nosso orçamento é apenas sujestivo e os pagamentos são gerados pela Universidade).",
    "",
    { b: "2. Aplicação do Visto" },
    "",
    `${fraseVisto} *Se o visto de seu partner ou um de seus dependentes for de data anterior ao vencimento do seu visto, por favor nos comunique o mais rápido possível*`,
    "",
    "Nosso Departamento de Vistos está em cópia neste e-mail e irá fazer uma pré-analise dos seus documentos que já temos em nosso sistema.",
    "",
    "Em até 48 hrs nosso departamento irá te enviar o checklist personalisado com todos os documentos necessários para a aplicação do visto, incluindo o formulario do visto e informações sobre a carta de GTE.",
    "",
    "Assim que você enviar os documentos complementares, nosso time irá fazer a analise final e enviar para que você confira tudo antes de aplicarmos o visto.",
    "",
    { b: "3. Seus Prazos" },
    "",
    `- Seu Pagamento – Para solicitar o COE junto a escola (documento que permite a aplicação do visto) recomendamos fazer o pagamento até 2 semanas ${marco}.`,
    "",
    `- Seus documentos para o Visto – Aqui na Hello nós temos muito cuidado com todos os detalhes da documentação para o visto e pedimos que nos envie tudo por e-mail até 2 semanas ${marco}. Esse prazo vai permitir que tenhamos o tempo necessário para revisar todos os documentos, incluindo sua cartinha de GTE. É possível que alguns documentos também precisem ser traduzidos, e isso também leva tempo.`,
    "",
    "- Prazos do visto – Depois que você fornecer toda a documentação e o visto estiver aplicado, a aprovação dele irá depender totalmente do Departamento de Imigração e os prazos de processamento podem ser conferidos no website (Processing times): https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500#aboutVisa-index-6",
    "",
    "Se você tiver qualquer dúvida durante seu processo não hesite em nos contatar, estamos aqui para te dar todo o suporte necessário!",
  ];

  // Nunca duas linhas em branco seguidas
  const limpos = blocos.filter((b, i) => b !== "" || blocos[i - 1] !== "");
  blocos.length = 0; blocos.push(...limpos);

  const text = blocos.map((b) => (typeof b === "string" ? b : b.b)).join("\n");

  const escH = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  // Só o link fixo do modelo vira <a>: texto vindo do CRM nunca vira atributo
  const IMMI = "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500#aboutVisa-index-6";
  const linkar = (s: string) => s.replace(IMMI, `<a href="${IMMI}">${IMMI}</a>`);
  const html = blocos.map((b) => {
    if (typeof b !== "string") return `<p style="margin:0"><b>${escH(b.b)}</b></p>`;
    // Linha em branco vira um parágrafo vazio: é o que dá o respiro ao colar no Gmail/Outlook
    if (!b) return `<p style="margin:0"><br></p>`;
    // Vencimento do visto em negrito, como no modelo
    const corpo = linkar(escH(b)).replace(/(SEU VISTO EXPIRA EM [^.]+\.)/, "<b>$1</b>");
    return `<p style="margin:0">${corpo}</p>`;
  }).join("\n");

  return { text, html: `<div style="font-family:Arial,sans-serif;font-size:14px">${html}</div>`, total, missing };
}
