/**
 * 16/12 — o Hoje do celular funciona sem internet: o que ele muda na rua fica numa fila e sobe
 * depois, cada mudança com a hora em que foi feita (`em`). Se a mesma coisa mudou aqui no PC
 * depois disso (a Ely marcou, ele mexeu no PC), vale a mais recente: a do celular é ignorada.
 */

/** A coisa mudou no PC depois da mudança que o celular está mandando? Sem `em` (celular antigo, ou na hora), nunca. Pura. */
export function mudouDepois(mudouEm: number | undefined, em: unknown): boolean {
  return typeof em === "number" && Number.isFinite(em) && typeof mudouEm === "number" && mudouEm > em;
}
