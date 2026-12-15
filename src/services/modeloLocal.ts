/**
 * O modelo local que existe de verdade (15/12). O nome guardado nos Ajustes podia apontar para um
 * modelo que não está mais no Ollama (trocamos o heretic 4B pelo qwen3.5:9b), e aí todo pedido
 * local voltava 404. Aqui o pedido vai para o modelo pedido se ele estiver instalado; senão para o
 * melhor que estiver: o qwen3.5:9b, depois outro qwen3.5 de texto, depois qualquer um de texto.
 */

/** Pura: o nome a usar, dado o pedido e o que o `/api/tags` listou. Lista vazia = sem como saber. */
export function escolherModeloLocal(pedido: string, instalados: string[]): string {
  if (!instalados.length) return pedido;
  const igual = (a: string, b: string) => a === b || a === `${b}:latest` || `${a}:latest` === b;
  if (instalados.some((m) => igual(m, pedido))) return pedido;
  // Visão e embeddings não conversam; o heretic fica só no modo sem censura (quem pede, pede pelo nome).
  const texto = instalados.filter((m) => !/(-vl|vision|embed|llava|moondream)/i.test(m));
  return texto.find((m) => /^qwen3\.5:9b/.test(m))
    ?? texto.find((m) => /^qwen3\.5:/.test(m))
    ?? texto.find((m) => !/heretic/i.test(m))
    ?? texto[0]
    ?? pedido;
}

let cache: { em: number; lista: string[] } = { em: 0, lista: [] };

/** O nome a usar agora. Lê a lista do Ollama no máximo uma vez por minuto; sem resposta, fica o pedido. */
export async function modeloLocalDisponivel(base: string, pedido: string): Promise<string> {
  if (Date.now() - cache.em > 60_000) {
    try {
      const r = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) {
        const j = (await r.json()) as { models?: { name: string }[] };
        cache = { em: Date.now(), lista: (j.models ?? []).map((m) => m.name) };
      }
    } catch { /* Ollama fora: quem chamar sobe ou cai no erro de sempre */ }
  }
  const nome = escolherModeloLocal(pedido, cache.lista);
  if (nome !== pedido) console.warn(`[ollama] "${pedido}" não está instalado; usando "${nome}".`);
  return nome;
}

/** Só para os testes. */
export function zerarModeloLocal(): void { cache = { em: 0, lista: [] }; }
