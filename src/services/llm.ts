import { getApiKey, getConfig, getGeminiKey, getOpenRouterKey, marcarModeloMorto } from "../main/config";
import { apiKeyError, networkError } from "./errors";
import { modelosGemini } from "./gemini";
import { cotaEsgotada, registrarUsoGemini } from "./cotaGemini";
import { registrarModelo } from "./contextoComando";
import { anotarLimites, aprenderLatencia, Falha, falhaHttp, modeloBloqueado, registrarFalha, registrarSucesso } from "./cotaProvedores";
import { modeloLocalDisponivel } from "./modeloLocal";
import { garantirOllama } from "./ollamaVivo";

/**
 * Uma porta só para os dois provedores de chat: a Groq (nuvem) e o Ollama (local).
 *
 * Antes o `brain.ts` tinha dois `fetch` quase idênticos, um em `decideBrain` e outro em
 * `composeChatReply`. Com dois provedores viraria quatro, e a próxima correção de
 * cabeçalho ou de timeout seria aplicada em três lugares e esquecida no quarto.
 *
 * 🔴 O OLLAMA USA O ENDPOINT NATIVO, NÃO O COMPATÍVEL COM OPENAI
 *
 * Medido em 14/08/2026, não suposto:
 *
 *   POST /v1/chat/completions  → honra `response_format: json_object`,
 *                                mas IGNORA `keep_alive` (o `ollama ps` seguiu
 *                                mostrando o padrão de 5 minutos)
 *   POST /api/chat             → honra `format: "json"` E `keep_alive`
 *                                (o prazo caiu para 59 s como pedido)
 *
 * O `keep_alive` é o que tira o modelo da VRAM sozinho depois de um minuto sem comando —
 * sem ele, ~2,6 GB ficam presos na GPU o tempo todo, competindo com jogo aberto nesta
 * máquina de 8 GB. Por isso o caminho nativo, mesmo sendo um formato de corpo a mais
 * para manter.
 */

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
/** O Gemini fala o mesmo dialeto da Groq (OpenAI) neste endereço — ver `noGemini`. */
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
/** 10/12: as reservas grátis, no mesmo dialeto OpenAI (o dono: "a cota estoura"). */
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

type Nuvem = Exclude<Provider, "ollama">;
const URLS: Record<Nuvem, string> = { groq: GROQ_URL, gemini: GEMINI_URL, openrouter: OPENROUTER_URL };
/** A chave de cada provedor de nuvem (vazia = fora da cadeia). */
export function chaveDoProvedor(p: Provider): string {
  if (p === "groq") return getApiKey();
  if (p === "gemini") return getGeminiKey();
  if (p === "openrouter") return getOpenRouterKey();
  return "";
}
function cabecalhos(p: Nuvem, chave: string): Record<string, string> {
  const h: Record<string, string> = { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" };
  // O OpenRouter pede (opcional) quem chama; sem dado pessoal.
  if (p === "openrouter") { h["HTTP-Referer"] = "https://github.com/elysium"; h["X-Title"] = "ELYSIUM"; }
  return h;
}

/**
 * 24/10: com a chave do Gemini, o que ia para o Ollama (as rotinas de fundo e a conversa curta)
 * vai para o Flash-Lite — sem modelo de 2,6 GB na GPU nem servidor local para manter de pé. O
 * Ollama só entra se o Gemini falhar e a reserva offline estiver ligada em Ajustes.
 */
function noGemini(p: { provider: Provider; soLocal?: boolean }): boolean {
  // 10/12: `soLocal` = é o modelo local mesmo (a cadeia já tentou a nuvem antes).
  return p.provider === "ollama" && !p.soLocal && !!getGeminiKey();
}
let ultimoModeloLeve = "";
/** O elo "flash" (21/12): o Gemini mais forte que ainda tem cota hoje. Sem nenhum, falha na hora e a cadeia segue. */
async function modeloForteGemini(): Promise<string> {
  const livre = (await modelosGemini(getGeminiKey())).flash.slice(0, 3).find((m) => !cotaEsgotada(m) && !modeloBloqueado("gemini", m));
  if (!livre) throw new ProviderError("gemini", "os Gemini fortes estão sem cota agora", 429, "");
  return livre;
}
async function modeloLeveGemini(): Promise<string> {
  // 10/12: pula o Flash-Lite que acabou de tomar 429 (cotaProvedores); todos fora = falha na hora.
  const lista = (await modelosGemini(getGeminiKey())).lite;
  const livre = lista.find((m) => !modeloBloqueado("gemini", m));
  if (!livre) throw new ProviderError("gemini", "todos os Flash-Lite estão sem cota agora", 429, "");
  ultimoModeloLeve = livre;
  return ultimoModeloLeve;
}

export type Provider = "groq" | "ollama" | "gemini" | "openrouter";
/** Quem respondeu de fato: o Gemini atende os pedidos "ollama" quando há chave (24/10). */
type ProvedorReal = Provider;

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  /** Só em mensagens do assistente que pediram ferramentas (bloco 78). */
  tool_calls?: ChamadaDeFerramenta[];
  /** Só em mensagens `tool`: a qual chamada este resultado responde. */
  tool_call_id?: string;
  /** Só em mensagens `tool`: o nome da ferramenta (o Ollama usa isto em vez do id). */
  name?: string;
}

// ── Ferramentas (bloco 78) ────────────────────────────────────────────────────
//
// Os dois provedores falam o dialeto da OpenAI para ferramentas, com uma diferença que
// importa: a Groq devolve `arguments` como STRING JSON e exige `tool_call_id` na resposta;
// o Ollama devolve `arguments` como OBJETO e ignora o id (aceita `tool_name`). Aqui os
// dois viram o mesmo `ChamadaDeFerramenta`, e a mensagem `tool` leva id e nome.

export interface DefinicaoDeFerramenta {
  name: string;
  description: string;
  /** JSON Schema dos argumentos (`type: "object"`). */
  parameters: Record<string, unknown>;
}

export interface ChamadaDeFerramenta {
  id: string;
  name: string;
  args: Record<string, unknown>;
  /** 27/11: o `extra_content` do Gemini (traz a `thought_signature`), que volta igual na rodada seguinte. */
  extra?: unknown;
}

export interface RespostaComFerramentas {
  /** Texto do assistente (vazio quando ele só pediu ferramentas). */
  content: string;
  toolCalls: ChamadaDeFerramenta[];
}

/** Uma chamada SEM stream, com ferramentas oferecidas. Nenhum dos dois provedores é obrigado a usá-las. */
export interface PedidoComFerramentas {
  provider: Provider;
  model: string;
  messages: ChatMessage[];
  tools: DefinicaoDeFerramenta[];
  temperature: number;
  maxTokens: number;
  timeoutMs?: number;
  /** 10/12: é o modelo local de verdade (sem o desvio para o Gemini). */
  soLocal?: boolean;
  /** 21/12: cancela o pedido (outro modelo da cadeia respondeu antes). */
  sinal?: AbortSignal;
}

export interface ChatPedido {
  provider: Provider;
  model: string;
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
  /** Pede JSON estrito. O roteador usa; a conversa não. */
  json?: boolean;
  timeoutMs?: number;
  /**
   * Quanto o modelo raciocina antes de responder (só modelos com raciocínio na Groq, como o
   * gpt-oss). Texto curto e criativo (frase do Hoje, dica, ideia) pede "low": no padrão o
   * raciocínio comia o teto inteiro e a resposta saía vazia (08/10).
   */
  esforco?: "low" | "medium" | "high";
  /**
   * Recebe cada pedaço de texto conforme o modelo escreve. Presente → a chamada é feita
   * em modo stream (NDJSON no Ollama, SSE na Groq) e o retorno continua sendo o texto
   * inteiro, então quem não liga para pedaços não muda nada.
   *
   * Com stream o timeout vira INATIVIDADE (tempo sem chegar pedaço), não total: uma
   * resposta longa não pode ser morta por ser longa, e um modelo travado ainda é pego.
   */
  onToken?: (token: string) => void;
  /** 21/12: cancela o pedido (outro modelo da cadeia respondeu antes). Cancelado não conta como falha. */
  sinal?: AbortSignal;
  /** 05/11: vai direto ao Ollama, sem passar pelo Gemini (modo sem censura). */
  soLocal?: boolean;
  /**
   * 10/12: tarefa de fundo (ideias, aprendizado, resumo…). Vai pela cadeia "fundo", e
   * `provider`/`model` só valem sem chave de nuvem nenhuma.
   */
  fundo?: boolean;
}

/** Erro de provedor com a causa legível, para quem chama decidir se cai no fallback. */
export class ProviderError extends Error {
  constructor(public provider: ProvedorReal, message: string, public status?: number, public corpo?: string) {
    super(message);
    this.name = "ProviderError";
  }
}

/**
 * O sinal de timeout da CONEXÃO.
 *
 * Sem stream, `AbortSignal.timeout` cobre tudo — cabeçalhos e corpo — e é o que se quer.
 * Com stream ele mataria uma resposta longa no meio, porque continua contando enquanto o
 * corpo chega; aí o sinal só vale até os cabeçalhos (`liberar()` depois do `fetch`) e o
 * corpo fica com o timeout de inatividade do `lerLinhas`.
 */
function sinalDeConexao(p: ChatPedido): { signal: AbortSignal; liberar: () => void } {
  const padrao = p.provider === "ollama" ? 60_000 : 30_000;
  const ms = p.timeoutMs ?? padrao;
  const com = (s: AbortSignal) => (p.sinal ? AbortSignal.any([s, p.sinal]) : s);
  if (!p.onToken) return { signal: com(AbortSignal.timeout(ms)), liberar: () => {} };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException(`sem resposta em ${ms} ms`, "TimeoutError")), ms);
  return { signal: com(ctrl.signal), liberar: () => clearTimeout(timer) };
}

/** A falha de rede como a cota entende: passou do prazo é diferente de sem conexão. */
const falhaDeRede = (e: unknown): Falha => (e instanceof Error && e.name === "TimeoutError" ? { tempo: true } : { rede: true });

/**
 * O raciocínio de cada família. Os Gemini fortes pensam bastante por padrão (o Flash levava de 3 a
 * 30 s); aqui a resposta é curta e a pressa manda. O Lite já vem no mínimo.
 */
function raciocinio(prov: Provider, modelo: string, esforco?: "low" | "medium" | "high"): Record<string, unknown> {
  if (prov === "openrouter") return RACIOCINIO_CURTO;
  if (prov === "groq") return esforco && /gpt-oss/i.test(modelo) ? { reasoning_effort: esforco } : {};
  if (prov === "gemini" && !/lite|^gemini-[12]\b/.test(modelo)) return { reasoning_effort: esforco ?? "low" };
  return {};
}

/** Endereço base do Ollama sem o sufixo `/v1`, que só serve ao endpoint compatível. */
function baseOllama(): string {
  const bruto = (getConfig().ollamaBaseUrl || "http://127.0.0.1:11434").trim();
  return bruto.replace(/\/+$/, "").replace(/\/v1$/, "");
}

/**
 * Quando a Groq recusou por limite (429) pela última vez. O card "Saúde" usa: limite
 * recente com o Ollama fora do ar é exatamente o "não responde" de 29/09/2026.
 */
let ultimoLimiteGroq = 0;
export function momentoDoUltimoLimiteGroq(): number {
  return ultimoLimiteGroq;
}

export function baseDoOllama(): string {
  return baseOllama();
}

/**
 * 15/12: quase todos os `:free` com ferramentas do OpenRouter são modelos que pensam. Sem limite,
 * pensavam além do prazo do fundo (8 s) e voltavam vazios ("frase descartada, 0 caracteres"),
 * cada tentativa gastando a cota grátis do dia. Esforço baixo e o pensamento fora da resposta
 * (`enabled: false` é recusado pelos que só funcionam pensando: medido no glm-5.3 e no muse-ember).
 */
const RACIOCINIO_CURTO = { reasoning: { effort: "low", exclude: true } };

/**
 * O raciocínio do gpt-oss e dos grátis do OpenRouter conta no `max_tokens`: pedidos curtos (200 a 300)
 * acabavam antes do texto. 25/12: vinham vazios, cortados ou como "Failed to validate JSON" (400).
 */
export const folgaParaPensar = (prov: Provider, modelo: string) => (prov === "openrouter" || (prov === "groq" && /gpt-oss/i.test(modelo)) ? 700 : 0);

/** No fundo, quanto se espera um grátis do OpenRouter antes de passar ao próximo. */
const PRAZO_DO_GRATIS_MS = 15_000;

/** O que impede de ler o JSON da resposta (cercas e texto em volta não contam); `null` = está bom. Pura. */
export function erroDoJson(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "a resposta veio vazia";
  const i = t.search(/[[{]/), f = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  try { JSON.parse(i >= 0 && f > i ? t.slice(i, f + 1) : t); return null; }
  catch (e) { return e instanceof Error ? e.message.slice(0, 120) : "JSON inválido"; }
}

/** A Groq recusa ela mesma o JSON que o modelo dela não fechou. */
const jsonRecusado = (status: number | undefined, corpo = "") => status === 400 && /json_validate_failed|validate JSON|generate JSON/i.test(corpo);

/**
 * 25/12: JSON inválido (a Groq recusa com 400, os outros mandam torto) → o mesmo modelo tenta mais uma
 * vez, sabendo do erro e com mais espaço. Errou de novo, sobe como falha e a cadeia troca de modelo.
 */
async function chamarNuvem(p: ChatPedido, prov: Nuvem): Promise<string> {
  if (!p.json || p.onToken) return pedirNuvem(p, prov);
  let erro: string | null;
  try {
    const texto = await pedirNuvem(p, prov);
    erro = erroDoJson(texto);
    if (!erro) return texto;
  } catch (e) {
    if (!(e instanceof ProviderError) || !jsonRecusado(e.status, e.corpo)) throw e;
    erro = "o JSON não fechou";
  }
  const messages: ChatMessage[] = [...p.messages, { role: "user", content: `Sua última resposta não era um JSON válido (${erro}). Responda de novo só com o JSON completo, curto e sem mais nada.` }];
  const maxTokens = p.maxTokens * 2;
  const { cabeNoLimite, estimarTokens } = await import("./cadeia");
  if (!cabeNoLimite({ provider: prov, model: p.model }, estimarTokens(messages) + maxTokens + folgaParaPensar(prov, p.model))) throw new ProviderError(prov, `JSON inválido (${erro}), e a segunda tentativa não cabe no limite do minuto`);
  const texto = await pedirNuvem({ ...p, messages, maxTokens, temperature: 0 }, prov, true);
  const denovo = erroDoJson(texto);
  if (denovo) throw new ProviderError(prov, `JSON inválido duas vezes (${denovo})`);
  return texto;
}

/**
 * Lê a resposta. 25/12: o OpenRouter manda o 200 na hora e o texto só depois; o prazo que vencia aqui
 * contava como ACERTO, e o modelo mudo voltava sempre para o começo da fila. Um erro no meio da
 * resposta também vem dentro de um 200.
 */
async function lerCorpo<T>(res: Response, prov: Nuvem, modelo: string, sinal?: AbortSignal): Promise<T> {
  let j: T & { error?: { code?: unknown }; choices?: { error?: { code?: unknown } }[] };
  try { j = await res.json(); }
  catch (e) {
    if (sinal?.aborted) throw e;
    registrarFalha(prov, modelo, falhaDeRede(e));
    throw networkError(String(e));
  }
  const erro = j.error ?? j.choices?.[0]?.error;
  if (erro) throw falhaNoMeio(prov, modelo, erro);
  return j;
}
/** Só conta como acerto quem respondeu alguma coisa, e JSON só depois de validado: torto na segunda vez é falha. Vazio porque o nosso teto acabou não é culpa do modelo. */
function anotarResposta(p: ChatPedido, segunda: boolean, prov: Nuvem, modelo: string, texto: string, fim?: string | null): void {
  if (p.json && !p.onToken && erroDoJson(texto)) registrarFalha(prov, modelo, segunda ? { torto: true } : { perdoada: true });
  else if (texto.trim()) registrarSucesso(prov, modelo);
  else registrarFalha(prov, modelo, fim === "length" ? { perdoada: true } : { vazio: true });
}
function falhaNoMeio(prov: Nuvem, modelo: string, erro: { code?: unknown }): ProviderError {
  const corpo = JSON.stringify(erro).slice(0, 2000), status = Number(erro.code) || 502;
  registrarFalha(prov, modelo, { status, corpo });
  return new ProviderError(prov, `HTTP ${status} no meio da resposta ${corpo.slice(0, 300)}`, status, corpo);
}

/**
 * Uma chamada a um provedor de nuvem no dialeto OpenAI (Groq, Gemini, OpenRouter). Era só
 * Groq/Gemini (`chamarGroq`); 10/12 os quatro passam por aqui, com a cota anotada em
 * `cotaProvedores` para a cadeia pular o que acabou de recusar.
 */
async function pedirNuvem(p: ChatPedido, prov: Nuvem, segunda = false): Promise<string> {
  const apiKey = chaveDoProvedor(prov);
  if (!apiKey) throw apiKeyError(prov);
  const gemini = prov === "gemini";

  let res: Response;
  let modeloUsado = p.model;
  const conexao = sinalDeConexao(p);
  const t0 = Date.now();
  try {
    // O modelo se escolhe antes: "sem cota" na escolha não é falha de rede.
    if (gemini) modeloUsado = p.model === "flash" ? await modeloForteGemini() : p.provider === "ollama" || !p.model ? await modeloLeveGemini() : p.model;
    res = await fetch(URLS[prov], {
      method: "POST",
      headers: cabecalhos(prov, apiKey),
      body: JSON.stringify({
        model: modeloUsado,
        messages: p.messages,
        temperature: p.temperature,
        max_tokens: p.maxTokens + (p.json || p.fundo ? folgaParaPensar(prov, modeloUsado) : 0),
        ...(p.json ? { response_format: { type: "json_object" } } : {}),
        ...(p.onToken ? { stream: true } : {}),
        ...raciocinio(prov, modeloUsado, p.esforco),
      }),
      signal: conexao.signal,
    });
  } catch (e) {
    if (e instanceof ProviderError || p.sinal?.aborted) throw e;
    registrarFalha(prov, modeloUsado, falhaDeRede(e));
    throw networkError(String(e));
  } finally {
    conexao.liberar();
  }

  anotarLimites(prov, modeloUsado, res.headers);
  if (!res.ok) {
    const corpo = await corpoCurto(res);
    if (gemini) registrarUsoGemini("texto", modeloUsado, res.status, corpo);
    registrarFalha(prov, modeloUsado, segunda && jsonRecusado(res.status, corpo) ? { torto: true } : falhaHttp(res, corpo));
    if (res.status === 401) throw apiKeyError(prov);
    // Modelo aposentado: anota para o `getConfig()` seguinte já devolver o padrão, em
    // vez de bater no mesmo id morto em todo comando até alguém editar o código.
    if (prov === "groq" && res.status === 404 && /model_not_found|does not exist/i.test(corpo)) {
      marcarModeloMorto("groq", p.model);
    }
    if (prov === "groq" && res.status === 429) ultimoLimiteGroq = Date.now();
    throw new ProviderError(prov, `HTTP ${res.status} ${corpo.slice(0, 300)}`, res.status, corpo);
  }
  if (gemini) registrarUsoGemini("texto", modeloUsado, res.status);

  if (p.onToken) {
    let primeira = 0, erro: { code?: unknown } | undefined, fim: string | null | undefined;
    // SSE: linhas "data: {...}" separadas por linha em branco, terminando em "data: [DONE]".
    const { texto, calou } = await lerLinhas(res, p.timeoutMs ?? 30_000, (linha) => {
      if (!linha.startsWith("data:")) return null;
      const bruto = linha.slice(5).trim();
      if (!bruto || bruto === "[DONE]") return null;
      try {
        const j = JSON.parse(bruto) as { error?: { code?: unknown }; choices?: { delta?: { content?: string }; finish_reason?: string | null }[] };
        erro ??= j.error;
        fim = j.choices?.[0]?.finish_reason ?? fim;
        return j.choices?.[0]?.delta?.content ?? null;
      } catch { return null; }
    }, (t) => { if (!primeira) { primeira = Date.now(); aprenderLatencia(prov, p.model, primeira - t0); } p.onToken!(t); });
    // Quem perdeu a largada dupla não assina a resposta.
    if (p.sinal?.aborted) return texto;
    if (erro && !texto) throw falhaNoMeio(prov, modeloUsado, erro);
    if (calou && !texto) { registrarFalha(prov, modeloUsado, { tempo: true }); throw networkError(`${prov}/${modeloUsado} não escreveu nada no prazo`); }
    anotarResposta(p, segunda, prov, modeloUsado, texto, fim);
    registrarModelo(`${prov}/${modeloUsado}`);
    return texto;
  }

  const dados = await lerCorpo<{ choices?: { message?: { content?: string | null }; finish_reason?: string }[] }>(res, prov, modeloUsado, p.sinal);
  const texto = dados.choices?.[0]?.message?.content ?? "";
  anotarResposta(p, segunda, prov, modeloUsado, texto, dados.choices?.[0]?.finish_reason);
  // Os grátis do OpenRouter variam muito: a velocidade que vale é a dos pedidos de verdade.
  if (prov === "openrouter" && texto) aprenderLatencia(prov, p.model, Date.now() - t0);
  if (!p.sinal?.aborted) registrarModelo(`${prov}/${modeloUsado}`);
  return texto;
}

/**
 * 15/12: o Ollama parado sobe escondido (o `ollama serve`, sem janela; nunca com jogo na frente)
 * e o pedido tenta de novo uma vez. Antes, o modelo local de reserva nunca respondia: o servidor
 * estava parado ou o modelo guardado não existia mais.
 */
async function postOllama(corpo: Record<string, unknown>, signal: AbortSignal): Promise<Response> {
  const ir = () => fetch(`${baseOllama()}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal });
  try { return await ir(); }
  catch (e) {
    if (signal.aborted || !(await garantirOllama(baseOllama()))) throw e;
    return ir();
  }
}

async function chamarOllama(pedido: ChatPedido): Promise<string> {
  const cfg = getConfig();
  const p = { ...pedido, model: await modeloLocalDisponivel(baseOllama(), pedido.model) };

  let res: Response;
  const conexao = sinalDeConexao(p);
  try {
    res = await postOllama({
        model: p.model,
        messages: p.messages,
        stream: Boolean(p.onToken),
        // 29/10: modelos que pensam (qwen3.5) gastavam o teto pensando e devolviam vazio.
        think: false,
        ...(p.json ? { format: "json" } : {}),
        // Descarrega da VRAM sozinho depois deste tempo sem uso. Ver o cabeçalho.
        keep_alive: cfg.ollamaKeepAlive || "60s",
        options: {
          temperature: p.temperature,
          num_predict: p.maxTokens,
          num_ctx: cfg.ollamaNumCtx || 8192,
        },
      // Mais folgado que o da nuvem de propósito: a primeira chamada depois de o modelo
      // sair da VRAM paga o recarregamento, que nesta máquina leva alguns segundos.
      }, conexao.signal);
  } catch (e) {
    if (p.sinal?.aborted) throw e;
    registrarFalha("ollama", p.model, { rede: true });
    throw new ProviderError("ollama", `não consegui falar com o Ollama: ${String(e)}`);
  } finally {
    conexao.liberar();
  }

  if (!res.ok) {
    const corpo = await corpoCurto(res);
    // O Ollama devolve `{"error":"model 'x' not found"}` quando o modelo não foi puxado
    // nesta máquina. Mesmo tratamento do lado da nuvem — ver `marcarModeloMorto`.
    // `400 invalid model name` é o mesmo caso na prática: um nome que o Ollama não aceita.
    if ((res.status === 404 && /not found/i.test(corpo)) || (res.status === 400 && /invalid model/i.test(corpo))) {
      marcarModeloMorto("ollama", p.model);
    }
    throw new ProviderError("ollama", `HTTP ${res.status} ${corpo}`);
  }
  registrarModelo(`ollama/${p.model}`);

  if (p.onToken) {
    // NDJSON: um objeto por linha, `message.content` com o pedaço, `done: true` no fim.
    return (await lerLinhas(res, p.timeoutMs ?? 60_000, (linha) => {
      try {
        const j = JSON.parse(linha) as { message?: { content?: string }; done?: boolean };
        return j.message?.content ?? null;
      } catch { return null; }
    }, p.onToken)).texto;
  }

  const dados = await res.json() as { message?: { content?: string } };
  return dados.message?.content ?? "";
}

/**
 * Lê o corpo linha a linha, entrega cada pedaço a `onToken` e devolve o texto inteiro (`calou` = o prazo venceu).
 *
 * O timeout é de inatividade: o cronômetro recomeça a cada linha de dados que chega. 25/12: o aviso
 * ": OPENROUTER PROCESSING" não conta, senão um modelo mudo segura o pedido para sempre. Cancelar o
 * leitor aborta a conexão — o modelo local para de gerar, em vez de terminar a resposta
 * para ninguém e segurar a GPU.
 */
async function lerLinhas(
  res: Response,
  inatividadeMs: number,
  extrair: (linha: string) => string | null,
  onToken: (token: string) => void,
): Promise<{ texto: string; calou: boolean }> {
  const reader = res.body?.getReader();
  if (!reader) return { texto: "", calou: false };
  const decoder = new TextDecoder();
  let texto = "", resto = "", calou = false;

  let timer: NodeJS.Timeout | undefined;
  const rearmar = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { calou = true; reader.cancel("inatividade").catch(() => {}); }, inatividadeMs);
  };
  rearmar();

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      resto += decoder.decode(value, { stream: true });
      const linhas = resto.split(/\r?\n/);
      resto = linhas.pop() ?? "";
      for (const linha of linhas) {
        // SSE (nuvem) ou um objeto por linha (Ollama).
        if (/^(data:|\{)/.test(linha)) rearmar();
        const pedaco = extrair(linha.trim());
        if (pedaco) { texto += pedaco; onToken(pedaco); }
      }
    }
    const ultimo = extrair(resto.trim());
    if (ultimo) { texto += ultimo; onToken(ultimo); }
  } finally {
    clearTimeout(timer);
  }
  return { texto, calou };
}

export async function callChat(p: ChatPedido): Promise<string> {
  if (p.fundo && !p.soLocal) {
    // Import tardio: a cadeia importa este arquivo.
    const { cabeNoLimite, cadeiaDe, estimarTokens, naCadeia } = await import("./cadeia");
    // 25/12: todas as reservas fora agora = o fundo desiste. Antes caía no modelo principal da conversa.
    if (cadeiaDe("fundo").length) {
      const tam = estimarTokens(p.messages) + p.maxTokens, prazo = p.timeoutMs ?? 30_000;
      const r = await naCadeia("fundo", async (elo, corrida) => {
        const q: ChatPedido = { ...p, provider: elo.provider, model: elo.model, sinal: corrida.sinal, esforco: p.esforco ?? "low" };
        const texto = elo.provider === "ollama" ? await chamarOllama(q)
          : await chamarNuvem({ ...q, timeoutMs: elo.provider === "openrouter" ? Math.min(prazo, PRAZO_DO_GRATIS_MS) : prazo }, elo.provider);
        if (!texto.trim()) throw new Error("resposta vazia");
        return texto;
      }, { pular: (elo) => !cabeNoLimite(elo, tam + folgaParaPensar(elo.provider, elo.model)) });
      return r.valor;
    }
  }
  if (!p.soLocal && noGemini(p)) {
    try { return await chamarNuvem(p, "gemini"); }
    catch (e) { if (!getConfig().ollamaReserva) throw e; }
  }
  return p.provider === "ollama" ? chamarOllama(p) : chamarNuvem(p, p.provider);
}

/** Mensagens no formato de cada provedor: a Groq quer `arguments` em string, o Ollama em objeto. */
function mensagensParaFerramentas(msgs: ChatMessage[], provider: Provider): unknown[] {
  return msgs.map(m => {
    if (m.role === "assistant" && m.tool_calls?.length) {
      return {
        role: "assistant",
        content: m.content ?? "",
        tool_calls: m.tool_calls.map(c => ({
          id: c.id, type: "function",
          function: { name: c.name, arguments: provider !== "ollama" ? JSON.stringify(c.args) : c.args },
          // Sem isto o Gemini 3 recusa a 2ª rodada: "missing a thought_signature" (HTTP 400).
          // 22/12: a chamada feita por OUTRO modelo (a Groq caiu na 2ª rodada) não tem a assinatura; este
          // valor é o que o Google documenta para histórico de fora. Sem ele o Gemini recusava tudo.
          ...(c.extra ? { extra_content: c.extra } : provider === "gemini" ? { extra_content: { google: { thought_signature: "skip_thought_signature_validator" } } } : {}),
        })),
      };
    }
    if (m.role === "tool") {
      return provider !== "ollama"
        ? { role: "tool", tool_call_id: m.tool_call_id, content: m.content }
        : { role: "tool", tool_name: m.name, content: m.content };
    }
    return { role: m.role, content: m.content };
  });
}

function lerChamadas(brutas: unknown): ChamadaDeFerramenta[] {
  if (!Array.isArray(brutas)) return [];
  return brutas.flatMap((c, i) => {
    const fn = (c as { function?: { name?: string; arguments?: unknown } }).function;
    if (!fn?.name) return [];
    let args: Record<string, unknown> = {};
    if (typeof fn.arguments === "string") { try { args = JSON.parse(fn.arguments); } catch { args = {}; } }
    else if (fn.arguments && typeof fn.arguments === "object") args = fn.arguments as Record<string, unknown>;
    const extra = (c as { extra_content?: unknown }).extra_content;
    return [{ id: (c as { id?: string }).id ?? `chamada-${i}`, name: fn.name, args, ...(extra ? { extra } : {}) }];
  });
}

export async function callChatComFerramentas(p: PedidoComFerramentas): Promise<RespostaComFerramentas> {
  const tools = p.tools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } }));
  const gemini = noGemini(p);
  const prov: Provider = gemini ? "gemini" : p.provider;
  const messages = mensagensParaFerramentas(p.messages, prov);

  if (prov !== "ollama") {
    const apiKey = chaveDoProvedor(prov);
    if (!apiKey) throw apiKeyError(prov);
    let res: Response;
    let modeloUsado = p.model;
    const t0 = Date.now(), prazo = AbortSignal.timeout(p.timeoutMs ?? 30_000);
    try {
      if (prov === "gemini") modeloUsado = p.model === "flash" ? await modeloForteGemini() : gemini || !p.model ? await modeloLeveGemini() : p.model;
      res = await fetch(URLS[prov], {
        method: "POST",
        headers: cabecalhos(prov, apiKey),
        body: JSON.stringify({ model: modeloUsado, messages, tools, tool_choice: "auto", temperature: p.temperature, max_tokens: p.maxTokens, ...raciocinio(prov, modeloUsado, prov === "groq" ? "low" : undefined) }),
        signal: p.sinal ? AbortSignal.any([prazo, p.sinal]) : prazo,
      });
    } catch (e) {
      if (e instanceof ProviderError || p.sinal?.aborted) throw e;
      registrarFalha(prov, modeloUsado, falhaDeRede(e));
      throw networkError(String(e));
    }
    anotarLimites(prov, modeloUsado, res.headers);
    if (!res.ok) {
      const corpo = await corpoCurto(res);
      if (prov === "gemini") registrarUsoGemini("texto", modeloUsado, res.status, corpo);
      registrarFalha(prov, modeloUsado, falhaHttp(res, corpo));
      if (res.status === 401) throw apiKeyError(prov);
      if (prov === "groq" && res.status === 404 && /model_not_found|does not exist/i.test(corpo)) marcarModeloMorto("groq", p.model);
      if (prov === "groq" && res.status === 429) ultimoLimiteGroq = Date.now();
      throw new ProviderError(prov, `HTTP ${res.status} ${corpo.slice(0, 300)}`, res.status, corpo);
    }
    if (prov === "gemini") registrarUsoGemini("texto", modeloUsado, res.status);
    const dados = await lerCorpo<{ choices?: { message?: { content?: string | null; tool_calls?: unknown } }[] }>(res, prov, modeloUsado, p.sinal);
    registrarSucesso(prov, modeloUsado);
    aprenderLatencia(prov, p.model, Date.now() - t0);
    if (!p.sinal?.aborted) registrarModelo(`${prov}/${modeloUsado}`);
    const msg = dados.choices?.[0]?.message;
    return { content: msg?.content ?? "", toolCalls: lerChamadas(msg?.tool_calls) };
  }

  const cfg = getConfig();
  let res: Response;
  const modelo = await modeloLocalDisponivel(baseOllama(), p.model);
  const corpoDoPedido = {
    model: modelo, messages, tools, stream: false, think: false,
    keep_alive: cfg.ollamaKeepAlive || "60s",
    options: { temperature: p.temperature, num_predict: p.maxTokens, num_ctx: cfg.ollamaNumCtx || 8192 },
  };
  const prazo = AbortSignal.any([AbortSignal.timeout(p.timeoutMs ?? 60_000), ...(p.sinal ? [p.sinal] : [])]);
  try {
    res = await postOllama(corpoDoPedido, prazo);
    // 15/12: o qwen3.5:9b às vezes escreve a chamada num formato que o Ollama não lê ("expected
    // element type <function>", 500) — 3 em 47 na bancada. Uma segunda tentativa costuma passar.
    if (res.status === 500 && /expected element type/i.test(await res.clone().text())) res = await postOllama(corpoDoPedido, prazo);
  } catch (e) { registrarFalha("ollama", modelo, { rede: true }); throw new ProviderError("ollama", `não consegui falar com o Ollama: ${String(e)}`); }
  if (!res.ok) {
    const corpo = await corpoCurto(res);
    if ((res.status === 404 && /not found/i.test(corpo)) || (res.status === 400 && /invalid model/i.test(corpo))) marcarModeloMorto("ollama", modelo);
    throw new ProviderError("ollama", `HTTP ${res.status} ${corpo}`);
  }
  registrarModelo(`ollama/${modelo}`);
  const dados = await res.json() as { message?: { content?: string; tool_calls?: unknown } };
  return { content: dados.message?.content ?? "", toolCalls: lerChamadas(dados.message?.tool_calls) };
}

/** O Ollama está de pé e com o modelo pedido? Usado pelo dashboard e pela config. */
export async function ollamaDisponivel(modelo?: string): Promise<{ ok: boolean; detalhe: string }> {
  try {
    const res = await fetch(`${baseOllama()}/api/tags`, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return { ok: false, detalhe: `o Ollama respondeu HTTP ${res.status}` };

    const nomes = ((await res.json()) as { models?: { name: string }[] }).models?.map(m => m.name) ?? [];
    if (!modelo) return { ok: true, detalhe: `${nomes.length} modelo(s) disponível(is)` };

    const achou = nomes.some(n => n === modelo || n.startsWith(`${modelo}:`));
    return achou
      ? { ok: true, detalhe: `"${modelo}" disponível` }
      : { ok: false, detalhe: `"${modelo}" não foi baixado — rode: ollama pull ${modelo}` };
  } catch {
    return { ok: false, detalhe: "o Ollama não está rodando (inicie o serviço)" };
  }
}

async function corpoCurto(res: Response): Promise<string> {
  // 10/12: 2 mil caracteres — o `quotaId` do Gemini (por minuto ou por dia) vem lá embaixo.
  try { return (await res.text()).slice(0, 2000); } catch { return ""; }
}
