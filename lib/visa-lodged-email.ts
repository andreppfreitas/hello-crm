import type { Lead } from "@/types";

/**
 * E-mail ao aluno quando o visto é aplicado (etapa "Visa Application Lodged").
 * Texto da Hello; só muda o primeiro nome. Os títulos de cada bloco vão em
 * negrito na versão HTML.
 */

const BLOCOS: { titulo?: string; texto: string[] }[] = [
  { texto: [
    "Esperamos que esteja bem.",
    "Boa sorte com o seu visto aplicado e obrigado por confiar em nossos serviços.",
  ] },
  { texto: ["Gostaríamos de enfatizar a importância de sua responsabilidade no processo de aplicação para o visto de estudante."] },
  { titulo: "Exame médico e documentos adicionais:", texto: [
    "É essencial que compreenda a necessidade de agendar e realizar os exames médicos requeridos, visto que a falta destes pode resultar na recusa de sua aplicação de visto. É importante ressaltar que a responsabilidade de agendar tais exames é inteiramente do estudante. Portanto, é improvável que nossa equipe entre em contato para verificar se o agendamento foi realizado, a menos que haja uma solicitação específica da imigração. Nesse caso, a falta de informação pode levar a uma recusa definitiva de seu visto.",
    "Vale lembrar que a Imigração também poderá solicitar documentos adicionais no seu processo.",
  ] },
  { titulo: "Atenção ao seu email:", texto: [
    "Pedimos que fique sempre atento(a) ao seu e-mail e assegure-se de que o comprovante de agendamento do exame médico foi enviado para nossa equipe na Hello Australia.",
    "Lembre-se que a sua escola também enviará informações relevantes para o seu email.",
    "Sua atenção e cooperação são fundamentais para o sucesso de seu processo de aplicação de visto.",
  ] },
  { titulo: "Aulas, progresso acadêmico e pagamentos:", texto: [
    "Além disso, gostaríamos de lembrar que é obrigatório o comparecimento às orientações do curso, bem como a manutenção de um progresso acadêmico satisfatório. O pagamento dos custos escolares em dia é crucial, assim como o cumprimento de todas as condições estabelecidas pelo seu visto.",
  ] },
  { titulo: "OSHC:", texto: [
    "Por fim, siga os passos enviados para ativação do seu OSHC enviado junto com a sua apólice de seguro. Tenha certeza de que está familiarizado(a) com seu seguro saúde para quando tiver necessidade de usá-lo.",
  ] },
  { titulo: "Restrição de viagem:", texto: [
    "Para os estudantes que estão aguardando a aprovação do visto sob um Bridging Visa A, enfatizamos que a saída do país só é permitida mediante a aplicação e aprovação de um Bridging Visa B. É fundamental que essa aplicação seja feita com no mínimo duas semanas de antecedência da sua viagem programada.",
  ] },
  { texto: ["Em caso de dúvidas, nossa equipe está à disposição para auxiliá-lo(a) em todas as etapas deste processo. Agradecemos sua atenção e colaboração."] },
];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function buildVisaLodgedEmail(lead: Lead): { text: string; html: string } {
  const nome = lead.fullName.trim().split(/\s+/)[0] || "[NOME]";
  const saudacao = `Hello, ${nome}!`;

  const text = [saudacao, ...BLOCOS.map((b) => [b.titulo, ...b.texto].filter(Boolean).join("\n"))].join("\n\n");

  const p = (c: string) => `<p style="margin:0;font-family:Arial,sans-serif;font-size:14px">${c}</p>`;
  const vazio = p("<br>");
  const html = [p(esc(saudacao)), vazio, ...BLOCOS.flatMap((b) => [
    ...(b.titulo ? [p(`<b>${esc(b.titulo)}</b>`)] : []),
    ...b.texto.map((t) => p(esc(t))),
    vazio,
  ])].join("\n");

  return { text, html };
}
