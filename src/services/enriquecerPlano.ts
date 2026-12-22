import { getConfig, getGeminiKey } from "../main/config";
import { gerarGemini } from "./gemini";
import { callChat } from "./llm";
import { itensLimpos, ItemPlano, TipoPlano } from "./planos";

/**
 * 01/12: monta as fichas de um plano ("os filmes do Tim Burton" → cada filme com ano, gênero, nota,
 * onde assistir e um resumo). Gemini com a busca do Google (dados atuais: onde está passando
 * agora); sem ele, a Groq pelo que sabe. Devolve só o que conseguiu ler — nunca trava o plano.
 */

const CAMPOS: Record<TipoPlano, string> = {
  filmes: '"Ano", "Gênero", "Nota" (IMDb, ex.: 7,9), "Duração", "Onde assistir" (streaming no Brasil hoje, ou "aluguel")',
  series: '"Ano", "Temporadas", "Gênero", "Nota" (IMDb), "Onde assistir" (no Brasil hoje)',
  livros: '"Autor", "Ano", "Páginas", "Gênero"',
  compras: '"Quantidade", "Preço médio" (R$), "Onde comprar"',
  estudo: '"Matéria", "Tempo estimado", "Material"',
  trabalho: '"Etapa", "Tempo estimado", "Precisa de"',
  evento: '"Quando", "Onde", "Levar"',
  geral: 'os 2 a 4 rótulos que fizerem sentido',
};

export function promptDoPlano(pedido: string, tipo: TipoPlano, jaTem: string[]): string {
  return `Monte as fichas de um plano pessoal, em português do Brasil, para um app de lista com caixas de marcar.
Pedido dele: "${pedido}"
Tipo: ${tipo}
${jaTem.length ? `Ele já fez/viu (marque como feito: true): ${jaTem.join("; ")}\n` : ""}Responda SÓ com JSON, sem markdown:
{"titulo": "nome curto do plano", "descricao": "uma linha: a ordem ou o objetivo", "itens": [{"titulo": "...", "resumo": "1 ou 2 frases, sem spoiler", "campos": {${CAMPOS[tipo]}}, "feito": false}]}
- A lista é COMPLETA: inclua também o que ele disse que já viu/fez/comprou, com "feito": true, no lugar certo da ordem.
- A ordem dos itens é a ordem em que ele deve fazer (se ele disse a ordem, use a dele; filmes/séries: ordem de lançamento, salvo pedido).
- "titulo" é o nome com que saiu no Brasil (ex.: "Os Fantasmas se Divertem", não "Beetlejuice"; "Edward Mãos de Tesoura"); o original vai em campos."Título original" quando for diferente.
- Dados reais e conferidos; o que não souber, deixe o campo de fora (nunca invente nota ou onde assistir).
- No máximo 30 itens.`;
}

/** Tira o JSON da resposta (às vezes vem com ```json ou texto antes). Pura. */
export function lerJsonDoPlano(texto: string): { titulo?: string; descricao?: string; itens: (Omit<ItemPlano, "id" | "feito"> & { feito?: boolean })[] } | null {
  const ini = texto.indexOf("{"), fim = texto.lastIndexOf("}");
  if (ini < 0 || fim <= ini) return null;
  try {
    const j = JSON.parse(texto.slice(ini, fim + 1)) as { titulo?: unknown; descricao?: unknown; itens?: unknown[] };
    const brutos = Array.isArray(j.itens) ? j.itens : [];
    const limpos = itensLimpos(brutos);
    const feitos = new Set(brutos.filter((b) => (b as { feito?: unknown })?.feito === true).map((b) => String((b as { titulo?: unknown }).titulo ?? "").trim()));
    return {
      titulo: typeof j.titulo === "string" ? j.titulo.trim().slice(0, 80) : undefined,
      descricao: typeof j.descricao === "string" ? j.descricao.trim().slice(0, 200) : undefined,
      itens: limpos.map((i) => ({ ...i, ...(feitos.has(i.titulo) ? { feito: true } : {}) })),
    };
  } catch { return null; }
}

export async function enriquecerPlano(pedido: string, tipo: TipoPlano, jaTem: string[] = []): Promise<ReturnType<typeof lerJsonDoPlano>> {
  const prompt = promptDoPlano(pedido, tipo, jaTem);
  if (getGeminiKey()) {
    const r = await gerarGemini({ mensagens: [{ papel: "user", texto: prompt }], buscar: true, leve: true, temperatura: 0.2, maxTokens: 8192, prazoMs: 60_000 }).catch(() => null);
    const lido = r?.texto ? lerJsonDoPlano(r.texto) : null;
    if (lido?.itens.length) { console.log(`[planos] fichas pelo Gemini (${r!.modelo}): ${lido.itens.length}`); return lido; }
  }
  // Sem o Gemini, em duas etapas (01/12: tudo de uma vez com busca passava de 75 s, e sem busca a
  // Groq trocava filmes e inventava onde assistir):
  //  1) a Groq PESQUISANDO traz só a lista certa — título no Brasil, ano, onde assistir/comprar;
  //  2) a Groq sem busca completa as fichas DESSA lista (resumo, gênero, nota), que são estáveis.
  // 21/12: a etapa 1 é a pesquisa do próprio app; a Groq com busca ficou de reserva.
  const { groqComBusca } = await import("./webSearch");
  const { pesquisarEResponder } = await import("./pesquisa");
  const pedidoDaLista = `Pesquise e liste, para este pedido: "${pedido}" (tipo ${tipo}).
Responda SÓ JSON: {"titulo": "nome curto do plano", "itens": [{"titulo": "nome no Brasil", "ano": "AAAA", "onde": "onde assistir/comprar no Brasil hoje, se souber", "feito": false}]}
Lista completa e na ordem certa (lançamento, salvo pedido); o que ele disse que já viu/fez vai com "feito": true. Só itens reais, conferidos.`;
  const pesquisada = await pesquisarEResponder({ sistema: "Você monta listas a partir de páginas pesquisadas.", pergunta: pedidoDaLista, consultas: [`${pedido}`.slice(0, 200), `${pedido} lista completa em ordem`.slice(0, 200)], json: true, maxTokens: 2500 }).catch(() => null);
  const lista = pesquisada && lerJsonDoPlano(pesquisada.texto.replace(/"ano"\s*:/g, '"_ano":'))?.itens.length ? pesquisada.texto : await groqComBusca(pedidoDaLista, 2500)
    .catch((e) => { console.warn("[planos] Groq com busca falhou:", e instanceof Error ? e.message : e); return ""; });
  const base = lerJsonDoPlano(lista.replace(/"ano"\s*:/g, '"_ano":'));
  let brutos: { titulo: string; ano?: string; onde?: string; feito?: boolean }[] = [];
  try {
    const ini = lista.indexOf("{"), fim = lista.lastIndexOf("}");
    const j = JSON.parse(lista.slice(ini, fim + 1)) as { itens?: { titulo?: string; ano?: unknown; onde?: unknown; feito?: unknown }[] };
    brutos = (j.itens ?? []).filter((i) => typeof i.titulo === "string" && i.titulo.trim()).map((i) => ({ titulo: String(i.titulo).trim(), ano: i.ano ? String(i.ano) : undefined, onde: i.onde ? String(i.onde) : undefined, feito: i.feito === true }));
  } catch { /* sem lista */ }
  const cfg = getConfig();
  const fixos = brutos.length ? `
Use EXATAMENTE estes itens, nesta ordem (não tire nem ponha): ${brutos.map((b) => `${b.titulo}${b.ano ? ` (${b.ano})` : ""}${b.feito ? " [feito]" : ""}`).join("; ")}.` : "";
  const conteudo = `${prompt}${fixos}
NÃO inclua "Onde assistir", "Onde comprar" nem "Preço médio" (isso já veio da pesquisa).`;
  const pedirFichas = (model: string) => callChat({ provider: "groq", model, temperature: 0.2, maxTokens: 6000, timeoutMs: 60_000, esforco: "low", messages: [{ role: "user", content: conteudo }] });
  const texto = await pedirFichas(cfg.brainModel)
    .catch((e) => (/429|rate limit/i.test(String(e)) ? pedirFichas("openai/gpt-oss-20b") : Promise.reject(e)))
    .catch((e) => { console.warn("[planos] Groq não montou as fichas:", e instanceof Error ? e.message : e); return ""; });
  let lido = lerJsonDoPlano(texto);
  if (lido) for (const i of lido.itens) {
    if (i.campos) for (const k of ["Onde assistir", "Onde comprar", "Preço médio"]) delete i.campos[k];
    const b = brutos.find((x) => x.titulo.toLowerCase() === i.titulo.toLowerCase());
    if (b?.onde) i.campos = { ...(i.campos ?? {}), [tipo === "compras" ? "Onde comprar" : "Onde assistir"]: b.onde.slice(0, 80) };
    if (b?.ano && !i.campos?.["Ano"]) i.campos = { ...(i.campos ?? {}), Ano: b.ano };
    if (b?.feito) i.feito = true;
  }
  // A ficha não veio, mas a lista sim: fica a lista (com ano e onde), melhor que nada.
  if (!lido?.itens.length && brutos.length) {
    lido = { titulo: base?.titulo, itens: brutos.map((b) => ({ titulo: b.titulo, campos: { ...(b.ano ? { Ano: b.ano } : {}), ...(b.onde ? { "Onde assistir": b.onde } : {}) }, ...(b.feito ? { feito: true } : {}) })) };
  }
  if (lido?.itens.length) console.log(`[planos] fichas pela Groq: ${lido.itens.length} (lista pesquisada: ${brutos.length})`);
  return lido?.itens.length ? lido : null;
}
