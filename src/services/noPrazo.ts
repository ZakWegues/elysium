/** Espera no máximo `ms`: passou disso, ou falhou, vale a reserva. O pedido segue, para quem quiser o resultado depois. */
export function noPrazo<T, R>(p: Promise<T>, ms: number, reserva: R): Promise<T | R> {
  let relogio: NodeJS.Timeout | undefined;
  return Promise.race([p.catch(() => reserva), new Promise<R>((ok) => { relogio = setTimeout(() => ok(reserva), ms); })]).finally(() => clearTimeout(relogio));
}
