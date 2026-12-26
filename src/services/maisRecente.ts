/**
 * 16/12 — o Hoje do celular funciona sem internet: o que ele muda na rua fica numa fila e sobe
 * depois, cada mudança com a hora em que foi feita (`em`). Se a mesma coisa mudou aqui no PC
 * depois disso (a Ely marcou, ele mexeu no PC), vale a mais recente: a do celular é ignorada.
 *
 * 26/12: a hora guardada é a da mudança, não a da chegada (senão, de dois toques na rua, o segundo
 * parecia mais velho que o primeiro), e cada campo tem a sua: concluir na rua e mudar a data no PC
 * são duas mudanças, e valem as duas.
 */

/** A coisa mudou no PC depois da mudança que o celular está mandando? Sem `em` (celular antigo, ou na hora), nunca. Pura. */
export function mudouDepois(mudouEm: number | undefined, em: unknown): boolean {
  return typeof em === "number" && Number.isFinite(em) && typeof mudouEm === "number" && mudouEm > em;
}

/** A hora da mudança que chegou: a do aparelho (nunca no futuro) ou agora. Pura. */
export function horaDaMudanca(em: unknown, agora = Date.now()): number {
  return typeof em === "number" && Number.isFinite(em) && em > 0 ? Math.min(em, agora) : agora;
}

/** Quando mudou por último, no todo e campo a campo. */
export interface Carimbado { mudouEm?: number; mudou?: Record<string, number> }

/** Anota a hora nos campos que mudaram (mexe em `x`). */
export function carimbar(x: Carimbado, campos: string[], em: number): void {
  x.mudou = { ...x.mudou, ...Object.fromEntries(campos.map((c) => [c, em])) };
  x.mudouEm = Math.max(x.mudouEm ?? 0, em);
}

/** Este campo mudou no PC depois da mudança que chegou? Sem hora por campo (dado antigo), vale a do todo. Pura. */
export function campoMudouDepois(x: Carimbado | undefined, campo: string, em: unknown): boolean {
  return !!x && mudouDepois(x.mudou ? x.mudou[campo] : x.mudouEm, em);
}
