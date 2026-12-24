import { semAcento } from "../regras";

/** O que está escrito nos botões da mesa de pôquer, em português e inglês, e que ação cada um é. */
export type AcaoNoPoker = "desistir" | "passar" | "pagar" | "aumentar";
export const NOMES_DO_POKER: Record<AcaoNoPoker, string[]> = {
  desistir: ["Desistir", "Fold", "Correr", "Largar"], passar: ["Passar", "Check", "Mesa", "Pedir mesa"], pagar: ["Pagar", "Call", "Igualar", "Cobrir"], aumentar: ["Aumentar", "Raise", "Apostar", "Bet", "Subir"],
};
const ACOES = Object.keys(NOMES_DO_POKER) as AcaoNoPoker[];
/** "Call 40" → pagar. "Check/Fold" é a jogada programada para depois, não um botão da vez. Pura. */
export function acaoDoBotao(nome: string): AcaoNoPoker | null {
  const t = semAcento(nome).replace(/[^a-z0-9/ ]+/g, " ").replace(/\s+/g, " ").trim(); if (!t || t.length > 40) return null;
  const quais = ACOES.filter((a) => NOMES_DO_POKER[a].some((n) => ` ${t.replace(/\//g, " ")} `.includes(` ${semAcento(n)} `)));
  // "Raise to 80", "Aumentar para 80": o valor junto não muda a ação. "Call any" também é programada.
  return quais.length === 1 && !/\b(any|qualquer|auto)\b/.test(t) && NOMES_DO_POKER[quais[0]].some((n) => t.startsWith(semAcento(n))) ? quais[0] : null;
}
export const ehBotaoDoPoker = (nome: string): boolean => acaoDoBotao(nome) !== null;
/** Na ordem de preferência, a primeira ação que tem botão na mesa. Pura. */
export function botaoDoPoker(ordem: readonly AcaoNoPoker[], vistos: readonly string[]): { acao: AcaoNoPoker; nome: string } | null {
  for (const acao of ordem) { const nome = vistos.find((v) => acaoDoBotao(v) === acao); if (nome) return { acao, nome: nome.trim() }; }
  return null;
}
