import { semAcento } from "./regras";

/** As entregas que o Lume leu no Classroom ou no Teams (01/01) viram tarefas em Hoje, com lembrete. */
const MES = "janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro";
const SEMANA = "segunda|terca|quarta|quinta|sexta|sabado|domingo";
const LIGA = "(?:(?:com entrega|para entregar|entregar|vence|prazo|que vence|ate|para|pra|no|na|em|dia|o|a|as)[\\s:]+)*";
const DATA = new RegExp(`[\\s,(\\-–—:]*\\b${LIGA}(?:(?:${SEMANA})(?:-feira)?[\\s,(]*(?:dia\\s+)?)?(\\d{1,2})(?:/(\\d{1,2})(?:/\\d{2,4})?| de (${MES})(?: de \\d{4})?)(?:[\\s,]*(?:as )?(\\d{1,2})(?:h|:)(\\d{2})?)?\\)?|[\\s,(\\-–—:]*\\b${LIGA}(hoje|amanha)\\b\\)?`, "g");

export const pediuEntregas = (pedido: string): boolean => /\b(?:o que|quais?|que|lista|mostra|ve|tem|falta\w*)\b/.test(semAcento(pedido)) && /\b(?:entregar|entregas?|pendent\w*|atividades?|tarefas?|trabalhos?|licoes|licao)\b/.test(semAcento(pedido)) && !/\b(?:nota|entrega (?:a|o|minha|meu)|anexa)\b/.test(semAcento(pedido));

/** "Redação de Português para sexta, 9 de janeiro, e Lista 4..." → cada uma com o dia. Sem dia, não entra. Pura. */
export function entregasDaFala(fala: string, agora = new Date()): { texto: string; quando: string }[] {
  // Letra por letra, para as posições do texto sem acento valerem no original.
  const limpo = [...fala.normalize("NFC")].map((c) => semAcento(c).slice(0, 1) || " ").join(""), l: { texto: string; quando: string }[] = [];
  let de = 0;
  for (const m of limpo.matchAll(DATA)) {
    const trecho = fala.slice(de, m.index).split(/:\s|[;\n]/).at(-1)!; de = m.index! + m[0].length;
    const texto = trecho.replace(/^(?:[\s,.;•*\-–—]|\be\b|\btamb[ée]m\b)+/iu, "").replace(/^(?:voc[êe] (?:tem|precisa entregar|tem que entregar)|falta(?:m)? entregar|falta(?:m)?|tem)\s+(?:a|o|as|os)?\s*/iu, "").replace(/[\s,.;:(\-–—]+$/u, "").trim();
    if (texto.length < 3 || texto.length > 90) continue;
    const d = new Date(agora); d.setHours(0, 0, 0, 0);
    if (m[6]) { if (m[6] === "amanha") d.setDate(d.getDate() + 1); } else {
      const mes = m[2] ? Number(m[2]) - 1 : MES.split("|").indexOf(m[3]); d.setMonth(mes, Number(m[1]));
      if (mes < 0 || mes > 11 || d.getDate() !== Number(m[1])) continue;
      // Dezembro visto em janeiro é do ano que passou: já venceu, não vira lembrete para daqui a onze meses.
      if (mes - agora.getMonth() >= 9) continue;
      if (agora.getMonth() >= 8 && mes <= 3) d.setFullYear(d.getFullYear() + 1);
    }
    if (d.getTime() < new Date(agora).setHours(0, 0, 0, 0)) continue;
    const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    l.push({ texto: `Entregar: ${texto[0].toUpperCase()}${texto.slice(1)}`, quando: m[4] ? `${dia}T${m[4].padStart(2, "0")}:${m[5] ?? "00"}` : dia });
  }
  return l.slice(0, 15);
}
