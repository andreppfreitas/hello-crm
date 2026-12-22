import type { Lead } from "@/types";

/** Primeiro contato com quem tem visto vencendo, em PT, ES ou EN. */

export type Idioma = "pt" | "es" | "en";

const FACEBOOK = "https://www.facebook.com/HelloAustralia/";
const dmy = (iso: string) => iso.split("-").reverse().join("/");

const PAISES_ES = /argentin|bol[ií]via|chile|col[oô]mbia|costa rica|cuba|equador|ecuador|el salvador|espa[nñ]a|spain|guatemala|honduras|m[eé]xic|nicar[aá]gua|panam[aá]|paragu|peru|per[uú]|rep[uú]blica dominicana|dominican|uruguai|uruguay|venezuel/i;

/** Idioma sugerido pelo país do passaporte; dá para trocar na tela. */
export function idiomaDoAluno(lead: Lead): Idioma {
  const pais = lead.country ?? "";
  if (/brasil|brazil|portugal/i.test(pais)) return "pt";
  if (PAISES_ES.test(pais)) return "es";
  return "en";
}

export function buildFirstContactEmail(lead: Lead, consultor: string, idioma: Idioma): { text: string; missing: string[] } {
  const missing: string[] = [];
  if (!lead.visaExpiryDate) missing.push("data de vencimento do visto");
  const data = lead.visaExpiryDate ? dmy(lead.visaExpiryDate) : "[DATA]";
  const quem = consultor.trim() || "[SEU NOME]";

  const textos: Record<Idioma, string[]> = {
    pt: [
      "Hello, tudo bem?",
      "",
      `Me chamo ${quem} e sou consultor da Hello Australia em Sydney.`,
      "",
      `Através do nosso sistema verifiquei que o seu visto está vencendo em ${data}, essa informação está correta?`,
      "Se você tiver interesse em renovar o seu visto para estudante na Austrália, eu posso te auxiliar com opções e preços para o seu plano.",
      "",
      "Nós trabalhamos com diversas instituições de ensino na Austrália, oferecendo cursos em diversas áreas:",
      "",
      "- Cursos de inglês, incluindo preparatórios para exames como IELTS e Cambridge",
      "- Cursos técnicos em uma ampla opção de áreas incluindo: Gerenciamento, Administração, Recursos Humanos, Fitness, Contabilidade, Construção, Hotelaria e Gastronomia, Marketing, Gerenciamento de Projetos, Engenharia, Educação infantil, Mecânica, Moda, Design e mais",
      "- Cursos superiores: Bacharelados e Mestrados em diversas áreas.",
      "",
      "Me conte, por favor, um pouco mais sobre seu histórico profissional e de estudos, além dos seus planos para o futuro para que nós possamos pensar na melhor estratégia para seu visto de estudante.",
      "",
      `Acompanhe nosso Facebook para ficar por dentro das nossas promoções e dicas para vida na Austrália ${FACEBOOK}`,
      "",
      "Aguardamos seu contato.",
      "Kind Regards",
    ],
    es: [
      "Hola, ¿cómo estás?",
      "",
      `Me llamo ${quem} y soy consultor de Hello Australia en Sídney.`,
      "",
      `A través de nuestro sistema vi que tu visa vence el ${data}, ¿es correcta esta información?`,
      "Si te interesa renovar tu visa de estudiante en Australia, puedo ayudarte con opciones y precios para tu plan.",
      "",
      "Trabajamos con diversas instituciones educativas en Australia, que ofrecen cursos en muchas áreas:",
      "",
      "- Cursos de inglés, incluidos preparatorios para exámenes como IELTS y Cambridge",
      "- Cursos técnicos en una amplia variedad de áreas, como: Gestión, Administración, Recursos Humanos, Fitness, Contabilidad, Construcción, Hotelería y Gastronomía, Marketing, Gestión de Proyectos, Ingeniería, Educación Infantil, Mecánica, Moda, Diseño y más",
      "- Estudios superiores: licenciaturas y maestrías en diversas áreas.",
      "",
      "Cuéntame, por favor, un poco más sobre tu experiencia profesional y académica, y sobre tus planes para el futuro, para que podamos pensar en la mejor estrategia para tu visa de estudiante.",
      "",
      `Sigue nuestro Facebook para enterarte de nuestras promociones y consejos para vivir en Australia ${FACEBOOK}`,
      "",
      "Quedamos atentos a tu respuesta.",
      "Kind Regards",
    ],
    en: [
      "Hello, how are you?",
      "",
      `My name is ${quem} and I'm a consultant at Hello Australia in Sydney.`,
      "",
      `Our system shows that your visa expires on ${data}. Is this information correct?`,
      "If you're interested in renewing your student visa in Australia, I can help you with options and prices for your plan.",
      "",
      "We work with many education providers across Australia, offering courses in a wide range of areas:",
      "",
      "- English courses, including preparation for exams such as IELTS and Cambridge",
      "- Vocational courses in many fields, including: Management, Business Administration, Human Resources, Fitness, Accounting, Construction, Hospitality and Commercial Cookery, Marketing, Project Management, Engineering, Early Childhood Education, Automotive, Fashion, Design and more",
      "- Higher education: Bachelor's and Master's degrees in many areas.",
      "",
      "Please tell me a bit more about your work and study background, and your plans for the future, so we can work out the best strategy for your student visa.",
      "",
      `Follow our Facebook page for our promotions and tips on life in Australia ${FACEBOOK}`,
      "",
      "Looking forward to hearing from you.",
      "Kind Regards",
    ],
  };

  return { text: textos[idioma].join("\n"), missing };
}
