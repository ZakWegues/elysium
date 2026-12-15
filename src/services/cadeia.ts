import Store from "electron-store";
import { getConfig } from "../main/config";
import { chaveDoProvedor, Provider, ProviderError } from "./llm";
import { modeloBloqueado, usosDoDia } from "./cotaProvedores";

/**
 * A cadeia de provedores (10/12). O dono: "a cota estoura" e "priorizo muito a velocidade".
 *
 * Cada tarefa tem a sua ordem, e um modelo que acabou de recusar (429, 401, 404, rede) fica fora
 * pelo tempo certo (`cotaProvedores`) — o pedido seguinte já começa no próximo, sem esperar:
 *
 *  - conversa e ferramentas: os mais rápidos primeiro (Groq gpt-oss, Gemini Flash-Lite), depois os
 *    grátis do OpenRouter na ordem da medição (`medirProvedores.ts`) e, por último, o
 *    modelo local (só com a reserva do Ollama ligada);
 *  - fundo (ideias do dia, aprendizado, resumo do histórico…): começa pelos que NÃO são os da
 *    conversa — o OpenRouter —, para o fundo não gastar a cota que o dono usa falando
 *    (medido 10/12: o resumo de fundo e o agente brigavam pelos 8 mil tokens/min do gpt-oss-120b).
 *
 * Provedor sem chave não entra. Puro o que dá (`montarCadeia`); o resto lê config e a rede.
 */

export type Tarefa = "conversa" | "ferramentas" | "fundo";
export interface Elo { provider: Provider; model: string }

/** Os grátis do OpenRouter que aceitam ferramentas, do mais rápido ao mais lento (palpite até medir). */
// 15/12: medidos com ferramenta (volume 40): muse-ember 2,5 s e scaledown/toolcall 2,2 s acertaram;
// o nemotron-lightning, que vinha primeiro, dava tempo esgotado no fundo.
export const OPENROUTER_PREFERIDOS = [
  "meta/muse-ember-1.1:free",
  "scaledown/toolcall:free",
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
  "recursive/flint-v1.1:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
];
export const GROQ_LEVE = "openai/gpt-oss-20b";
/**
 * Para as ferramentas, outro modelo da Groq com cota POR MINUTO própria: o gpt-oss-120b aceita 8 mil
 * tokens/min no plano grátis, e o agente gasta 2–3 chamadas por pedido. (O Llama 4 Scout saiu da
 * Groq; em 10/12 a chave enxerga gpt-oss-120b/20b e qwen3.8-27b.)
 */
export const GROQ_FERRAMENTAS = "qwen/qwen3.8-27b";

const guardado = new Store<{ ranking: Record<string, { ms: number; quando: number; ferramentas: boolean }>; openrouterLivres: { ids: string[]; quando: number } }>({
  name: "cadeia",
  defaults: { ranking: {}, openrouterLivres: { ids: [], quando: 0 } },
});

/** Ordena pela medição (mais rápido primeiro); quem não foi medido fica na ordem dada, depois. Pura. */
export function ordenarPelaMedicao(ids: string[], ranking: Record<string, { ms: number; ferramentas?: boolean }>, precisaFerramentas = false): string[] {
  const medidos = ids.filter((i) => ranking[i] && (!precisaFerramentas || ranking[i].ferramentas !== false)).sort((a, b) => ranking[a].ms - ranking[b].ms);
  const resto = ids.filter((i) => !ranking[i]);
  const ruins = precisaFerramentas ? ids.filter((i) => ranking[i]?.ferramentas === false) : [];
  return [...medidos, ...resto, ...ruins];
}

/**
 * A ordem de uma tarefa, dadas as chaves e a lista do OpenRouter. Pura — os testes montam à mão.
 * `ranking` usa as chaves "provedor/modelo".
 */
export function montarCadeia(
  tarefa: Tarefa,
  d: { groq: boolean; gemini: boolean; openrouter: boolean; ollama: boolean; groqModelo: string; ollamaModelo: string; openrouterLivres: string[]; ranking: Record<string, { ms: number; ferramentas?: boolean }> },
): Elo[] {
  const groq: Elo[] = d.groq ? [{ provider: "groq", model: d.groqModelo }, ...(d.groqModelo !== GROQ_LEVE ? [{ provider: "groq" as const, model: GROQ_LEVE }] : [])] : [];
  const gemini: Elo[] = d.gemini ? [{ provider: "gemini", model: "" }] : [];
  const rankOr: Record<string, { ms: number; ferramentas?: boolean }> = {};
  for (const [k, v] of Object.entries(d.ranking)) if (k.startsWith("openrouter/")) rankOr[k.slice("openrouter/".length)] = v;
  const livres = d.openrouterLivres.length ? d.openrouterLivres : OPENROUTER_PREFERIDOS;
  const base = [...OPENROUTER_PREFERIDOS.filter((m) => livres.includes(m)), ...livres.filter((m) => !OPENROUTER_PREFERIDOS.includes(m))];
  const openrouter: Elo[] = d.openrouter ? ordenarPelaMedicao(base, rankOr, tarefa === "ferramentas").slice(0, 5).map((model) => ({ provider: "openrouter", model })) : [];
  const ollama: Elo[] = d.ollama ? [{ provider: "ollama", model: d.ollamaModelo }] : [];
  const scout: Elo[] = d.groq ? [{ provider: "groq", model: GROQ_FERRAMENTAS }] : [];
  // Fundo: os que a conversa menos usa primeiro. Nunca o modelo que o agente usa primeiro (medido
  // 10/12: o resumo de fundo gastava os ~7 mil tokens/min do qwen3.8 e o agente caía no Gemini).
  if (tarefa === "fundo") return [...openrouter, ...groq.slice(-1), ...gemini, ...ollama];
  // Conversa e ferramentas: o gpt-oss-120b (o melhor rápido) → Gemini → o 20b (mesma Groq, cota
  // própria). O Gemini só passa à frente se a medição o achar MUITO mais rápido (50 ms não troca o
  // modelo bom pelo fraco).
  const ms = (e: Elo) => d.ranking[`${e.provider}/${e.model}`]?.ms;
  const gMs = groq[0] && ms(groq[0]), geMs = gemini[0] && ms(gemini[0]);
  const geminiNaFrente = !!gMs && !!geMs && geMs < gMs * 0.6;
  const rapidos = geminiNaFrente ? [...gemini, ...groq] : [...groq.slice(0, 1), ...gemini, ...groq.slice(1)];
  // Ferramentas: o Scout primeiro (cota folgada e rápido), a menos que a medição diga que ele não
  // chama ferramentas direito; na conversa ele fica de reserva depois dos outros da Groq.
  const scoutOk = d.ranking[`groq/${GROQ_FERRAMENTAS}`]?.ferramentas !== false;
  if (tarefa === "ferramentas") return [...(scoutOk ? scout : []), ...rapidos, ...openrouter, ...(scoutOk ? [] : scout), ...ollama];
  return [...rapidos, ...scout, ...openrouter, ...ollama];
}

/** A cadeia de agora: chaves, a lista do OpenRouter guardada e o ranking da última medição. */
export function cadeiaDe(tarefa: Tarefa): Elo[] {
  const cfg = getConfig();
  const g = guardado.get("openrouterLivres");
  return montarCadeia(tarefa, {
    groq: !!chaveDoProvedor("groq"),
    gemini: !!chaveDoProvedor("gemini"),
    openrouter: !!chaveDoProvedor("openrouter"),
    ollama: cfg.ollamaReserva === true,
    groqModelo: cfg.brainModel,
    ollamaModelo: cfg.ollamaChatModel,
    openrouterLivres: g.ids,
    ranking: guardado.get("ranking"),
  });
}

/** Os elos livres agora (sem os que estão fora por cota ou erro). */
export function elosLivres(tarefa: Tarefa, agora = Date.now()): Elo[] {
  // 15/12: o fundo (frase do Hoje, resumos, sugestões) gastava os 50 pedidos grátis do dia do
  // OpenRouter antes das 10 h, e o pedido de verdade ficava sem ele. Fundo usa no máximo 15.
  const orFundoEsgotado = tarefa === "fundo" && usosDoDia("openrouter", agora) >= OPENROUTER_FUNDO_POR_DIA;
  // O Gemini troca de modelo sozinho (o Flash-Lite com cota da vez, `cotaGemini`): não se bloqueia aqui.
  return cadeiaDe(tarefa).filter((e) => (e.provider === "gemini" || !modeloBloqueado(e.provider, e.model, agora)) && !(orFundoEsgotado && e.provider === "openrouter"));
}
const OPENROUTER_FUNDO_POR_DIA = 15;

/** Erro que vale tentar no próximo elo (cota, rede, servidor, chave, modelo fora). Pura. */
/**
 * 14/12: tokens por minuto do plano grátis da Groq por modelo (o 413 do qwen: 7322 pedidos, limite 7000).
 * Pedido estimado maior que o limite nem tenta: vai direto ao próximo elo. Fora da tabela = sem limite conhecido.
 */
const LIMITE_POR_MINUTO: [RegExp, number][] = [[/qwen/i, 7000], [/gpt-oss-120b/i, 8000], [/gpt-oss-20b/i, 8000], [/llama-3\.1-8b|instant/i, 6000]];
export function cabeNoLimite(elo: Elo, tokens: number): boolean {
  if (elo.provider !== "groq") return true;
  const lim = LIMITE_POR_MINUTO.find(([re]) => re.test(elo.model))?.[1];
  return lim === undefined || tokens < lim * 0.9;
}

/** Estimativa barata de tokens de um pedido (≈ 3,5 caracteres por token em português + JSON). Pura. */
export function estimarTokens(...partes: unknown[]): number {
  return Math.ceil(partes.reduce<number>((n, p) => n + (typeof p === "string" ? p.length : JSON.stringify(p ?? "").length), 0) / 3.5);
}

export function valeTentarOProximo(e: unknown): boolean {
  // 400 também: um grátis do OpenRouter pode não aceitar `response_format` e o próximo aceitar.
  return e instanceof ProviderError || e instanceof Error;
}

/**
 * Roda `fn` no primeiro elo livre; se ele falhar, no próximo. Devolve o valor e o elo que deu
 * certo. `inicio` permite começar depois de um elo (o agente, se o elo dele cair no meio).
 */
export async function naCadeia<T>(tarefa: Tarefa, fn: (elo: Elo) => Promise<T>, op: { pular?: (elo: Elo) => boolean } = {}): Promise<{ valor: T; elo: Elo }> {
  let ultimo: unknown = new Error("nenhum provedor de modelo disponível (sem chave ou todos fora agora)");
  for (const elo of elosLivres(tarefa)) {
    if (op.pular?.(elo)) continue;
    try {
      return { valor: await fn(elo), elo };
    } catch (e) {
      ultimo = e;
      if (!valeTentarOProximo(e)) break;
      console.warn(`[cadeia] ${tarefa}: ${elo.provider}/${elo.model || "lite"} falhou (${e instanceof Error ? e.message.slice(0, 120) : e}); tentando o próximo`);
    }
  }
  throw ultimo;
}

// ── Lista viva do OpenRouter e ranking ────────────────────────────────────────

/** Atualiza a lista dos `:free` com ferramentas (rota pública, sem chave). Uma vez a cada 6 h. */
export async function atualizarLivresDoOpenRouter(forcar = false): Promise<string[]> {
  const g = guardado.get("openrouterLivres");
  if (!forcar && g.ids.length && Date.now() - g.quando < 6 * 60 * 60_000) return g.ids;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return g.ids;
    const dados = (await res.json()) as { data?: { id: string; supported_parameters?: string[] }[] };
    const ids = (dados.data ?? []).filter((m) => m.id.endsWith(":free") && (m.supported_parameters ?? []).includes("tools")).map((m) => m.id);
    if (ids.length) guardado.set("openrouterLivres", { ids, quando: Date.now() });
    return ids.length ? ids : g.ids;
  } catch {
    return g.ids;
  }
}

export function gravarRanking(medidas: Record<string, { ms: number; ferramentas: boolean }>): void {
  const agora = Date.now();
  const r: Record<string, { ms: number; quando: number; ferramentas: boolean }> = {};
  for (const [k, v] of Object.entries(medidas)) r[k] = { ...v, quando: agora };
  guardado.set("ranking", r);
}

export function rankingAtual(): Record<string, { ms: number; quando: number; ferramentas: boolean }> {
  return guardado.get("ranking");
}
