import Store from "electron-store";
import { getConfig } from "../main/config";
import { chaveDoProvedor, Provider } from "./llm";
import { cotaEsgotada } from "./cotaGemini";
import { cabeAgora, deCastigo, latenciasAprendidas, modeloBloqueado, sobraParaOFundo, usosDoDia } from "./cotaProvedores";

/**
 * A cadeia de provedores (10/12). O dono: "a cota estoura" e "priorizo muito a velocidade".
 *
 * Cada tarefa tem a sua ordem, e um modelo que acabou de recusar (429, 401, 404, rede) fica fora
 * pelo tempo certo (`cotaProvedores`) — o pedido seguinte já começa no próximo, sem esperar:
 *
 *  - conversa e ferramentas: os mais rápidos primeiro (Groq gpt-oss, Gemini Flash-Lite), depois os
 *    grátis do OpenRouter na ordem da medição (`medirProvedores.ts`) e, por último, o
 *    modelo local (só com a reserva do Ollama ligada);
 *  - fundo (ideias do dia, aprendizado, resumo do histórico…): nunca o modelo principal da conversa
 *    (medido 10/12: o resumo de fundo e o agente brigavam pelos 8 mil tokens/min do gpt-oss-120b), e
 *    só começa quando não há pedido dele em andamento. 25/12: o leve da Groq primeiro, enquanto sobrar
 *    pedido do dia para a conversa, e um só grátis do OpenRouter por vez (em 6 dias de registro eles
 *    estouraram o prazo 79 vezes no fundo, até três seguidos no mesmo pedido).
 *
 * Provedor sem chave não entra. Puro o que dá (`montarCadeia`); o resto lê config e a rede.
 */

export type Tarefa = "conversa" | "ferramentas" | "fundo";
export interface Elo { provider: Provider; model: string }

/** Os grátis do OpenRouter que aceitam ferramentas, do mais rápido ao mais lento (palpite até medir). */
// 15/12: medidos com ferramenta (volume 40): scaledown/toolcall 2,2 s acertou; o nemotron-lightning,
// que vinha primeiro, dava tempo esgotado no fundo. 21/12: o muse-ember saiu da lista grátis; entraram
// os novos (quem não está na lista viva da conta não é usado, e a medição reordena).
export const OPENROUTER_PREFERIDOS = [
  "scaledown/toolcall-fast:free",
  "prime-intellect/intellect-4:free",
  "z-ai/glm-5.3:free",
  "scaledown/toolcall:free",
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
  "recursive/flint-v1.1:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
];
/** O elo do Gemini forte: `llm.ts` troca pelo melhor Flash com cota na hora. */
export const GEMINI_FORTE = "flash";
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

/** Recusam (400) todo pedido sem ferramenta: não servem para conversa nem para o fundo. */
export const SO_COM_FERRAMENTAS = /\/toolcall/;

/** Acima disso o modelo é lento de verdade: vale mais tentar um que ainda não foi medido. */
const LENTO_MS = 8000;

/** Ordena pela medição (mais rápido primeiro); depois quem não foi medido, na ordem dada; os lentos no fim. Pura. */
export function ordenarPelaMedicao(ids: string[], ranking: Record<string, { ms: number; ferramentas?: boolean }>, precisaFerramentas = false): string[] {
  const servem = ids.filter((i) => ranking[i] && (!precisaFerramentas || ranking[i].ferramentas !== false)).sort((a, b) => ranking[a].ms - ranking[b].ms);
  const medidos = servem.filter((i) => ranking[i].ms < LENTO_MS), lentos = servem.filter((i) => ranking[i].ms >= LENTO_MS);
  const resto = ids.filter((i) => !ranking[i]);
  const ruins = precisaFerramentas ? ids.filter((i) => ranking[i]?.ferramentas === false) : [];
  return [...medidos, ...resto, ...lentos, ...ruins];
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
  // 21/12: dois degraus do Gemini. "flash" é o modelo forte (Helium ou o Flash mais novo), poucos
  // usos por dia; "" é o Flash-Lite. Nas ferramentas o forte entra antes, a menos que esteja lento.
  const msFlash = d.ranking[`gemini/${GEMINI_FORTE}`]?.ms;
  const forte: Elo[] = d.gemini && (tarefa === "ferramentas" ? (msFlash ?? 0) < 4000 : tarefa === "conversa" && msFlash !== undefined && msFlash < 1500) ? [{ provider: "gemini", model: GEMINI_FORTE }] : [];
  const lite: Elo[] = d.gemini ? [{ provider: "gemini", model: "" }] : [];
  const gemini: Elo[] = [...forte, ...lite];
  const rankOr: Record<string, { ms: number; ferramentas?: boolean }> = {};
  for (const [k, v] of Object.entries(d.ranking)) if (k.startsWith("openrouter/")) rankOr[k.slice("openrouter/".length)] = v;
  const livres = d.openrouterLivres.length ? d.openrouterLivres : OPENROUTER_PREFERIDOS;
  const base = [...OPENROUTER_PREFERIDOS.filter((m) => livres.includes(m)), ...livres.filter((m) => !OPENROUTER_PREFERIDOS.includes(m))].filter((m) => tarefa === "ferramentas" || !SO_COM_FERRAMENTAS.test(m));
  const openrouter: Elo[] = d.openrouter ? ordenarPelaMedicao(base, rankOr, tarefa === "ferramentas").slice(0, 5).map((model) => ({ provider: "openrouter", model })) : [];
  const ollama: Elo[] = d.ollama ? [{ provider: "ollama", model: d.ollamaModelo }] : [];
  // Fundo: nunca o modelo que o agente usa primeiro.
  if (tarefa === "fundo") return [...groq.slice(-1), ...openrouter.slice(0, 1), ...lite, ...openrouter.slice(1), ...ollama];
  // Conversa e ferramentas: o gpt-oss-120b (o melhor rápido) → Gemini → o 20b (mesma Groq, cota
  // própria). O Gemini só passa à frente se a medição o achar MUITO mais rápido (50 ms não troca o
  // modelo bom pelo fraco).
  const ms = (e: Elo) => d.ranking[`${e.provider}/${e.model}`]?.ms;
  const gMs = groq[0] && ms(groq[0]), geMs = lite[0] && ms(lite[0]);
  const geminiNaFrente = !!gMs && !!geMs && geMs < gMs * 0.6;
  const rapidos = geminiNaFrente ? [...gemini, ...groq] : [...groq.slice(0, 1), ...gemini, ...groq.slice(1)];
  // 21/12: o qwen3.8 vinha na frente nas ferramentas, por ter cota própria, e errava pedido de várias
  // etapas ("o modelo é burro"). Agora entra depois dos bons; se a medição disser que ele não chama
  // ferramentas, vai para o fim.
  const qwen: Elo[] = d.groq ? [{ provider: "groq", model: GROQ_FERRAMENTAS }] : [];
  const qwenOk = d.ranking[`groq/${GROQ_FERRAMENTAS}`]?.ferramentas !== false;
  if (tarefa === "ferramentas") {
    const bons = geminiNaFrente ? [...gemini, ...groq.slice(0, 1)] : [...groq.slice(0, 1), ...gemini];
    return [...bons, ...(qwenOk ? qwen : []), ...groq.slice(1), ...openrouter, ...(qwenOk ? [] : qwen), ...ollama];
  }
  return [...rapidos, ...qwen, ...openrouter, ...ollama];
}

/** A cadeia de agora: chaves, a lista do OpenRouter guardada e o ranking da última medição. */
export function cadeiaDe(tarefa: Tarefa): Elo[] {
  const cfg = getConfig();
  const g = guardado.get("openrouterLivres");
  // A velocidade dos pedidos de verdade vale mais que a da última medição.
  const ranking: Record<string, { ms: number; ferramentas?: boolean }> = { ...guardado.get("ranking") };
  for (const [k, ms] of Object.entries(latenciasAprendidas())) ranking[k] = { ...ranking[k], ms };
  return montarCadeia(tarefa, {
    groq: !!chaveDoProvedor("groq"),
    gemini: !!chaveDoProvedor("gemini"),
    openrouter: !!chaveDoProvedor("openrouter"),
    ollama: cfg.ollamaReserva === true,
    groqModelo: cfg.brainModel,
    ollamaModelo: cfg.ollamaChatModel,
    openrouterLivres: g.ids,
    ranking,
  });
}

/**
 * Os elos livres agora (sem os que estão fora por cota ou erro). 25/12: com todos de castigo por demora
 * ou queda, a conversa ficava sem ninguém por até meia hora; agora tenta os que voltam primeiro. O fundo espera.
 */
export function elosLivres(tarefa: Tarefa, agora = Date.now(), pular?: (elo: Elo) => boolean): Elo[] {
  // 15/12: o fundo (frase do Hoje, resumos, sugestões) gastava os 50 pedidos grátis do dia do
  // OpenRouter antes das 10 h, e o pedido de verdade ficava sem ele. Fundo usa no máximo 15.
  const orFundoEsgotado = tarefa === "fundo" && usosDoDia("openrouter", agora) >= OPENROUTER_FUNDO_POR_DIA;
  const daVez = cadeiaDe(tarefa).filter((e) => !pular?.(e) && !(orFundoEsgotado && e.provider === "openrouter") && !(tarefa === "fundo" && !sobraParaOFundo(e.provider, e.model, agora)));
  // O Gemini troca de modelo sozinho (o Flash-Lite com cota da vez, `cotaGemini`): não se bloqueia aqui.
  const livres = daVez.filter((e) => e.provider === "gemini" || !modeloBloqueado(e.provider, e.model, agora));
  if (tarefa === "fundo" || livres.some((e) => e.provider !== "gemini")) return livres;
  const castigo = deCastigo(agora).filter((d) => daVez.some((e) => e.provider === d.provedor && (e.provider === "gemini" ? /flash/.test(d.modelo) && !cotaEsgotada(d.modelo) : e.model === d.modelo)));
  return [...livres, ...castigo.slice(0, 3).map((d) => ({ provider: d.provedor as Provider, model: d.modelo }))];
}
const OPENROUTER_FUNDO_POR_DIA = 15;

/**
 * 14/12: tokens por minuto do plano grátis da Groq por modelo (o 413 do qwen: 7322 pedidos, limite 7000).
 * Pedido estimado maior que o limite nem tenta: vai direto ao próximo elo. Fora da tabela = sem limite conhecido.
 */
const LIMITE_POR_MINUTO: [RegExp, number][] = [[/qwen/i, 7000], [/gpt-oss-120b/i, 8000], [/gpt-oss-20b/i, 8000], [/llama-3\.1-8b|instant/i, 6000]];
export function cabeNoLimite(elo: Elo, tokens: number): boolean {
  if (elo.provider !== "groq") return true;
  // 21/12: a própria Groq diz quanto sobra neste minuto; a tabela só vale antes da primeira resposta.
  const agora = cabeAgora(elo.provider, elo.model, tokens);
  if (agora !== undefined) return agora;
  const lim = LIMITE_POR_MINUTO.find(([re]) => re.test(elo.model))?.[1];
  return lim === undefined || tokens < lim * 0.9;
}

/** Estimativa barata de tokens de um pedido (≈ 3,5 caracteres por token em português + JSON). Pura. */
export function estimarTokens(...partes: unknown[]): number {
  return Math.ceil(partes.reduce<number>((n, p) => n + (typeof p === "string" ? p.length : JSON.stringify(p ?? "").length), 0) / 3.5);
}

/** O que cada tentativa recebe: o sinal que a cancela e `ganhar()`, chamado ao sair o 1º pedaço de texto. */
export interface Corrida { sinal: AbortSignal; /** `false` = outro modelo já respondeu; ignore o pedaço. */ ganhar: () => boolean }

/** O fundo não insiste: três modelos no máximo, para não queimar a cota do que o dono pede. */
const TENTATIVAS_DO_FUNDO = 3;

/** 25/12: chamadas dele (conversa e ferramentas) correndo agora. O fundo espera a vez, no máximo isto. */
let correndoAgora = 0;
const ESPERA_DO_FUNDO_MS = 20_000;
async function vezDoFundo(): Promise<void> {
  const ate = Date.now() + ESPERA_DO_FUNDO_MS;
  while (correndoAgora > 0 && Date.now() < ate) await new Promise((r) => setTimeout(r, 200));
}

/**
 * Roda `fn` no primeiro elo livre; se ele falhar, no próximo. Devolve o valor e o elo que deu certo.
 *
 * `largadaMs` liga a largada dupla (21/12: "demora para trocar de modelo"): se o elo não deu sinal
 * nesse prazo, o próximo larga junto. Vale o primeiro que responder e o outro é cancelado. No
 * máximo dois ao mesmo tempo, e o modelo local só entra quando não sobrou nuvem (ele acorda a GPU).
 */
export async function naCadeia<T>(tarefa: Tarefa, fn: (elo: Elo, corrida: Corrida) => Promise<T>, op: { pular?: (elo: Elo) => boolean; largadaMs?: number } = {}): Promise<{ valor: T; elo: Elo }> {
  if (tarefa === "fundo") await vezDoFundo();
  const fila = elosLivres(tarefa, Date.now(), op.pular);
  if (tarefa === "fundo") {
    const t0 = Date.now();
    const r = await correr(tarefa, fila.slice(0, TENTATIVAS_DO_FUNDO), fn, op.largadaMs ?? 0);
    // Só as falhas iam para o registro: não dava para saber quem acerta.
    console.log(`[cadeia] fundo: ${r.elo.provider}/${r.elo.model || "lite"} respondeu em ${Date.now() - t0} ms`);
    return r;
  }
  correndoAgora++;
  try { return await correr(tarefa, fila, fn, op.largadaMs ?? 0); }
  finally { correndoAgora--; }
}

/** A corrida em si, com a fila dada (os testes montam à mão). */
export function correr<T>(tarefa: string, fila: Elo[], fn: (elo: Elo, corrida: Corrida) => Promise<T>, largadaMs: number): Promise<{ valor: T; elo: Elo }> {
  return new Promise((resolver, recusar) => {
    const correndo = new Map<number, AbortController>();
    let proximo = 0, acabou = false, vencedor: number | null = null;
    let ultimo: unknown = new Error("nenhum provedor de modelo disponível (sem chave ou todos fora agora)");
    let relogio: NodeJS.Timeout | undefined;

    const largar = (peloRelogio: boolean): void => {
      clearTimeout(relogio);
      if (acabou || vencedor !== null) return;
      if (proximo >= fila.length) {
        if (!correndo.size) { acabou = true; recusar(ultimo); }
        return;
      }
      if (peloRelogio && (correndo.size >= 2 || fila[proximo].provider === "ollama")) return;
      if (correndo.size && fila[proximo].provider === "ollama") return;
      const n = proximo++, elo = fila[n], ctrl = new AbortController();
      correndo.set(n, ctrl);
      const ganhar = (): boolean => {
        if (acabou) return false;
        if (vencedor === null) {
          vencedor = n;
          clearTimeout(relogio);
          for (const [k, c] of correndo) if (k !== n) c.abort(new Error("outro modelo respondeu antes"));
        }
        return vencedor === n;
      };
      if (largadaMs > 0) relogio = setTimeout(() => {
        if (proximo < fila.length && correndo.size < 2 && fila[proximo].provider !== "ollama") console.log(`[cadeia] ${tarefa}: ${elo.provider}/${elo.model || "lite"} sem sinal em ${largadaMs} ms; o próximo larga junto`);
        largar(true);
      }, largadaMs);
      Promise.resolve().then(() => fn(elo, { sinal: ctrl.signal, ganhar })).then((valor) => {
        correndo.delete(n);
        if (!ganhar()) return;
        acabou = true;
        resolver({ valor, elo });
      }, (e) => {
        correndo.delete(n);
        if (acabou || (vencedor !== null && vencedor !== n)) return;
        vencedor = null;
        ultimo = e;
        console.warn(`[cadeia] ${tarefa}: ${elo.provider}/${elo.model || "lite"} falhou (${e instanceof Error ? e.message.slice(0, 120) : e}); tentando o próximo`);
        largar(false);
      });
    };
    largar(false);
  });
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
