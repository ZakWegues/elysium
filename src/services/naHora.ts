/**
 * A última leitura na hora, e a nova vindo por trás: o Hoje e as sugestões esperavam 2 a 4 s pelo
 * PowerShell a cada abertura (02/01). Mais velha que `renovarMs`, busca outra sem segurar a tela;
 * mais velha que `valeMs`, espera pela nova.
 */
export function naHora<T>(buscar: () => Promise<T>, renovarMs: number, valeMs: number): () => Promise<T> {
  let ultima: { em: number; dado: T } | null = null, emCurso: Promise<T> | null = null;
  const renovar = (): Promise<T> => emCurso ??= buscar().then((dado) => { ultima = { em: Date.now(), dado }; return dado; }).finally(() => { emCurso = null; });
  return async () => {
    const idade = ultima ? Date.now() - ultima.em : Infinity;
    if (!ultima || idade >= valeMs) return renovar();
    if (idade >= renovarMs) renovar().catch(() => { /* fica a última */ });
    return ultima.dado;
  };
}
