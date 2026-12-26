/**
 * Jogos para o briefing (25/11): o que saiu, o que vem e as promoções da loja da Steam (API pública,
 * sem chave, em reais). As notícias de lançamento vêm da pesquisa, em novidades.ts.
 */
const URL_LOJA = "https://store.steampowered.com/api/featuredcategories?cc=br&l=brazilian";
type Cru = Record<string, unknown>;
export interface JogoDaLoja { nome: string; desconto: number; preco: number; /** 25/12, para a aba Jogos. */ appid?: number; de?: number; ate?: number; imagem?: string }

export const emReais = (v: number): string => `R$ ${v.toFixed(2).replace(".", ",")}`;
/** O endereço da imagem, só se for do servidor de imagens de uma das duas lojas. Pura. */
export const fotoDaLoja = (u: unknown): string | null => (/^https:\/\/([\w-]+\.)+(steamstatic|steampowered|epicgames|unrealengine)\.com\//.test(String(u)) ? String(u) : null);

/** Pura. */
export function lerLoja(j: Cru): { promocoes: JogoDaLoja[]; maisVendidos: JogoDaLoja[] } {
  const ler = (k: string): JogoDaLoja[] => {
    const itens = (j[k] as Cru | undefined)?.items;
    const vistos = new Set<string>();
    // Preço em outra moeda viraria "R$" errado na tela.
    return (Array.isArray(itens) ? itens as Cru[] : []).filter((i) => !i.currency || i.currency === "BRL").map((i) => ({ nome: String(i.name ?? "").trim().slice(0, 80), desconto: Number(i.discount_percent) || 0, preco: (Number(i.final_price) || 0) / 100,
      // `type` 0 é jogo; pacote tem outro endereço na loja e fica sem número.
      ...(i.type === 0 && Number(i.id) > 0 ? { appid: Number(i.id) } : {}), ...(Number(i.original_price) > 0 ? { de: Number(i.original_price) / 100 } : {}),
      ...(Number(i.discount_expiration) > 0 ? { ate: Number(i.discount_expiration) * 1000 } : {}), ...(fotoDaLoja(i.header_image) ? { imagem: String(i.header_image) } : {}) }))
      .filter((i) => i.nome && !vistos.has(i.nome) && !!vistos.add(i.nome));
  };
  return { promocoes: ler("specials").filter((i) => i.desconto >= 30).sort((a, b) => b.desconto - a.desconto), maisVendidos: ler("top_sellers") };
}

/** "Em promoção na Steam: X (−75%, R$ 74,97)". Pura. */
export function topicoDaLoja(l: { promocoes: JogoDaLoja[]; maisVendidos: JogoDaLoja[] }): string | null {
  // Promoção de jogo que está entre os mais vendidos vale mais que a de um desconhecido.
  const famosos = new Set(l.maisVendidos.map((m) => m.nome));
  const p = [...l.promocoes].sort((a, b) => Number(famosos.has(b.nome)) - Number(famosos.has(a.nome)) || b.desconto - a.desconto).slice(0, 2);
  return p.length ? `Em promoção na Steam: ${p.map((x) => `${x.nome} (−${x.desconto}%, ${emReais(x.preco)})`).join(" e ")}` : null;
}

/** A vitrine da Steam. null = sem internet ou loja fora do ar. */
export async function lojaDaSteam(): Promise<{ promocoes: JogoDaLoja[]; maisVendidos: JogoDaLoja[] } | null> {
  try {
    const r = await fetch(URL_LOJA, { signal: AbortSignal.timeout(10_000) });
    return r.ok ? lerLoja(await r.json() as Cru) : null;
  } catch { return null; }
}

export async function promocoesDaSteam(): Promise<string | null> {
  const l = await lojaDaSteam();
  return l && topicoDaLoja(l);
}
