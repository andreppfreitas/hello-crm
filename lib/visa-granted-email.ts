import type { Lead } from "@/types";

/**
 * E-mail de parabéns quando o visto é aprovado (etapa "Visa Granted"), com o
 * #HelloFriends e o pedido de avaliação. Só muda o primeiro nome do aluno.
 */

export const LINK_FACEBOOK = "https://www.facebook.com/HelloAustralia/";
/** Link da página da Hello Sydney no Google para avaliações — preencher quando a Hello passar. */
export const LINK_GOOGLE_REVIEWS = "";

const PARAGRAFOS = [
  "É um prazer estar junto com você nesta experiência transformadora que é o intercâmbio.",
  "Sinta-se à vontade para compartilhar suas conquistas e entrar em contato comigo se precisar de alguma ajuda. Estou copiando neste e-mail a Ana Luyza, customer engagement que também está sempre à disposição para te dar todo o suporte necessário na sua jornada na Austrália.",
  "Além disso, gostaria de compartilhar com você nosso programa #HelloFriends criado para valorizar aqueles estudantes que indicam os serviços da Hello Australia para amigos 😊",
  "#HelloFriends",
  "Como funciona? Para cada estudante, de qualquer nacionalidade, que você indicar a Hello e que comprar um curso conosco, você receberá um gift card no valor de $50 para gastar em supermercados, bottle shops e lojas de departamentos (Prezzee).",
  "O programa é uma forma de agradecer os clientes que acreditam em nosso trabalho e que indicam a Hello Australia para seus amigos ❤",
  "Condições: Para enviarmos o giftcard por e-mail para você, o seu amigo deve estar na Austrália, informar o seu nome completo no atendimento e efetuar a entrada do curso. Assim, o consultor entrará em contato com você para confirmar os seus dados e o financeiro da Hello te enviará o giftcard.",
  "👉🏼 O programa é cumulativo, ou seja, você pode indicar quantos amigos quiser e ganhar $ 50 para cada um que fechar um curso com a Hello.",
  "🔗 Você tem algum amigo em mente que precisa renovar o visto de estudante? Envie-me os dados dele que eu entro em contato!",
  "Por fim, sua opinião é fundamental para nós. Compartilhar sua experiência na página da Hello no Google e em nossas redes sociais pode ajudar a inspirar outras pessoas e nos permite continuar aprimorando nossos serviços para impactar positivamente mais vidas através da educação:",
];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function buildVisaGrantedEmail(lead: Lead): { text: string; html: string } {
  const nome = lead.fullName.trim().split(/\s+/)[0] || "[NOME]";
  const titulo = `Parabéns pelo visto aprovado, ${nome}!😃`;
  const links: [string, string][] = [["Google Reviews SYD", LINK_GOOGLE_REVIEWS], ["Facebook Hello", LINK_FACEBOOK]];

  const text = [
    titulo,
    ...PARAGRAFOS,
    links.map(([r, u]) => (u ? `${r}: ${u}` : r)).join("\n"),
    "Qualquer dúvida, entre em contato comigo",
    "Kind Regards,",
  ].join("\n\n");

  const p = (c: string, extra = "") => `<p style="margin:0;font-family:Arial,sans-serif;font-size:14px${extra}">${c}</p>`;
  const vazio = p("<br>");
  const html = [
    p(`<b>${esc(titulo)}</b>`), vazio,
    ...PARAGRAFOS.flatMap((t) => [t === "#HelloFriends" ? p(`<b>${esc(t)}</b>`) : p(esc(t)), vazio]),
    ...links.map(([r, u]) => p(u ? `<a href="${u}">${esc(r)}</a>` : esc(r), ";padding-left:40px")), vazio,
    p("Qualquer dúvida, entre em contato comigo"), vazio,
    p("Kind Regards,"),
  ].join("\n");

  return { text, html };
}
