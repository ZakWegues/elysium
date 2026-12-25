import { getGeminiKey } from "../main/config";
import { buscaDoGoogleNegada, cotaEsgotada, negarBuscaDoGoogle, registrarUsoGemini } from "./cotaGemini";

/**
 * Gemini pela chave do Google AI Studio do dono (24/10). Rápido e de cota grande: escreve as telas
 * (os DADOS das telas prontas, em JSON com esquema, e o gerador livre) e é o modelo do Hermes.
 *
 * O modelo não é fixo: a lista da API diz quais a chave enxerga, e fica o **Flash** estável mais
 * novo (econômico e rápido), com o **Flash-Lite** de reserva. 404/429/5xx num modelo → o próximo.
 * A chave nunca vai para log nem para URL (vai no cabeçalho `x-goog-api-key`).
 */

const BASE = "https://generativelanguage.googleapis.com/v1beta";
const VALIDADE_LISTA_MS = 6 * 60 * 60_000;
// 14/12: o 2.5 saiu do ar (404 no log); a reserva, só usada sem a lista da API, é o 3.5 que responde.
const RESERVA = { flash: ["gemini-3.5-flash"], lite: ["gemini-3.5-flash-lite"] };

export type Busca = (url: string, init?: RequestInit) => Promise<Response>;
export type Modelos = { flash: string[]; lite: string[] };

/** Nomes sem número que não servem aqui (caros, de áudio, de imagem, ou apelidos). */
const NAO_SAO_FLASH = /^(pro|ultra|nano|omni|live|exp|embedding|transcribe|flash|robotics|tts|image|latest)$/;

/** "gemini-2.5-flash" → [2, 5]; nomes com sufixo (preview, exp, imagem, tts, data) não entram. Pura. */
function versao(nome: string, tipo: "flash" | "lite"): number[] | null {
  const re = tipo === "flash" ? /^gemini-(\d+(?:\.\d+)?)-flash$/ : /^gemini-(\d+(?:\.\d+)?)-flash-lite$/;
  const m = re.exec(nome);
  // 21/12: os novos vêm sem número ("gemini-helium", "gemini-helium-lite"): são os mais recentes.
  const semNumero = /^gemini-([a-z]+)(-lite)?$/.exec(nome);
  if (semNumero && !NAO_SAO_FLASH.test(semNumero[1]) && !!semNumero[2] === (tipo === "lite")) return [100];
  return m ? m[1].split(".").map(Number) : null;
}

/** Da lista da API: os Flash e os Flash-Lite estáveis, do mais novo para o mais velho. Pura. */
export function escolherModelos(nomes: string[]): Modelos {
  const ordenar = (tipo: "flash" | "lite") => nomes
    .map((n) => n.replace(/^models\//, ""))
    .map((n) => ({ n, v: versao(n, tipo) }))
    .filter((x): x is { n: string; v: number[] } => x.v !== null)
    .sort((a, b) => (b.v[0] - a.v[0]) || ((b.v[1] ?? 0) - (a.v[1] ?? 0)))
    .map((x) => x.n);
  const flash = ordenar("flash"), lite = ordenar("lite");
  return { flash: flash.length ? flash : RESERVA.flash, lite: lite.length ? lite : RESERVA.lite };
}

let lista: { em: number; chave: string; modelos: Modelos } | null = null;

/**
 * 09/11: a API ainda LISTA o 2.5 Flash e o Flash-Lite, mas responde 404 neles — cada pesquisa
 * gastava duas tentativas antes de chegar num modelo vivo. 404 tira o modelo das listas por 24 h.
 */
const sumidos = new Map<string, number>();
const SUMIDO_MS = 24 * 60 * 60_000;
function marcarSumido(modelo: string): void { sumidos.set(modelo, Date.now() + SUMIDO_MS); }
function vivo(modelo: string): boolean {
  const ate = sumidos.get(modelo);
  if (ate === undefined) return true;
  if (ate > Date.now()) return false;
  sumidos.delete(modelo);
  return true;
}
/** Tira os sumidos; se não sobrar nenhum, fica a lista como está (melhor tentar que desistir). */
function semSumidos(m: Modelos): Modelos {
  const tirar = (l: string[]) => { const v = l.filter(vivo); return v.length ? v : l; };
  return { flash: tirar(m.flash), lite: tirar(m.lite) };
}

/** Os modelos que a chave enxerga (cache de 6 h). Sem rede: os de reserva. */
export async function modelosGemini(chave: string, busca: Busca = fetch): Promise<Modelos> {
  if (lista && lista.chave === chave && Date.now() - lista.em < VALIDADE_LISTA_MS) return semSumidos(lista.modelos);
  try {
    const r = await busca(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": chave }, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json() as { models?: { name?: string; supportedGenerationMethods?: string[] }[] };
    const nomes = (j.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name ?? "");
    const modelos = escolherModelos(nomes);
    lista = { em: Date.now(), chave, modelos };
    return semSumidos(modelos);
  } catch (e) {
    console.warn("[gemini] lista de modelos indisponível:", e instanceof Error ? e.message : e);
    // 25/12: com o Google fora, cada chamada esperava 10 s por esta lista. Fica a última por 2 min.
    const modelos = lista?.chave === chave ? lista.modelos : RESERVA;
    lista = { em: Date.now() - VALIDADE_LISTA_MS + 2 * 60_000, chave, modelos };
    return semSumidos(modelos);
  }
}

/**
 * 26/10: o Flash mais novo nem sempre é o melhor — o gemini-3.8-flash estava sobrecarregado (503
 * "high demand", 109 s sem resposta). Mede os candidatos com um pedido mínimo, em paralelo, e
 * guarda a ordem por 30 min: quem responde mais rápido vai na frente; quem falhou, para o fim.
 */
let velocidade: { em: number; chave: string; ms: Map<string, number | null> } | null = null;
const VALIDADE_VELOCIDADE_MS = 30 * 60_000;

export async function medirModelosGemini(chave: string, busca: Busca = fetch): Promise<Map<string, number | null>> {
  if (velocidade && velocidade.chave === chave && Date.now() - velocidade.em < VALIDADE_VELOCIDADE_MS) return velocidade.ms;
  const { flash, lite } = await modelosGemini(chave, busca);
  // 21/12: os fortes têm poucos usos por dia; medir três deles a cada meia hora gastava a cota.
  const candidatos = [...lite.slice(0, 2), ...flash.slice(0, 1)];
  const medidas = await Promise.all(candidatos.map(async (modelo) => {
    // 26/10: no plano grátis os Flash têm 20 usos por dia; esgotado hoje não gasta nem um teste.
    if (cotaEsgotada(modelo)) return [modelo, null] as const;
    const t0 = Date.now();
    try {
      const r = await busca(`${BASE}/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": chave, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Responda só: ok" }] }], generationConfig: { maxOutputTokens: 16 } }),
        signal: AbortSignal.timeout(12_000),
      });
      registrarUsoGemini("texto", modelo, r.status, r.ok ? "" : await r.text().catch(() => ""));
      if (r.status === 404) marcarSumido(modelo);
      return [modelo, r.ok ? Date.now() - t0 : null] as const;
    } catch { return [modelo, null] as const; }
  }));
  const ms = new Map<string, number | null>(medidas);
  velocidade = { em: Date.now(), chave, ms };
  console.log("[gemini] latência:", medidas.map(([m, t]) => `${m} ${t === null ? "falhou" : t + " ms"}`).join(", "));
  return ms;
}

/** Ordena pela velocidade medida (sem medida = mantém a posição; falhou = fim). Pura. */
export function ordenarPorVelocidade(modelos: string[], ms: Map<string, number | null> | undefined): string[] {
  if (!ms) return modelos;
  const peso = (m: string, i: number) => { const t = ms.get(m); return t === undefined ? 50_000 + i : t === null ? 100_000 + i : t; };
  return modelos.map((m, i) => ({ m, p: peso(m, i) })).sort((a, b) => a.p - b.p).map((x) => x.m);
}

/**
 * O modelo do Hermes: o Flash-Lite mais rápido que respondeu; nenhum Lite → o Flash mais rápido.
 * Medido em 26/10: no Lite cada chamada do Hermes leva 1–3 s (chat 2–5 s, pesquisa ~7 s); no
 * Flash, 3–32 s, e o 3.7/3.8 nem respondiam. As respostas do Lite saíram certas.
 */
export async function modeloDoHermes(chave: string, busca: Busca = fetch, semCota: (m: string) => boolean = () => false): Promise<string> {
  const modelos = await modelosGemini(chave, busca);
  return escolherDoHermes(modelos, await medirModelosGemini(chave, busca), (m) => cotaEsgotada(m) || semCota(m));
}

/**
 * 27/11: a escolha em si. A medição vale 30 min, mas a cota pode acabar no meio: o modelo que ficou
 * sem cota depois de medido não volta a ser escolhido (antes, o Hermes reiniciava e subia de novo
 * no mesmo modelo travado). Todos sem cota → o mais rápido mesmo assim. Pura.
 */
export function escolherDoHermes({ flash, lite }: Modelos, ms: Map<string, number | null>, semCota: (m: string) => boolean): string {
  const ok = (m: string) => typeof ms.get(m) === "number" && !semCota(m);
  const respondeu = (m: string) => typeof ms.get(m) === "number";
  return ordenarPorVelocidade(lite, ms).find(ok) ?? ordenarPorVelocidade(flash, ms).find(ok)
    ?? lite.find((m) => !semCota(m)) ?? flash.find((m) => !semCota(m))
    ?? ordenarPorVelocidade(lite, ms).find(respondeu) ?? lite[0];
}

/** Um item da fila de reserva do Hermes (`fallback_providers` do perfil). */
export type ItemDaFila = Record<string, string>;

/**
 * 27/11: a fila de reserva do Hermes. Quando o modelo principal leva 429, o próprio Hermes passa
 * para o próximo da fila no mesmo pedido — sem o app reiniciar nada. Na frente, os outros Gemini
 * com cota (cada modelo tem a sua cota no plano grátis), Lite antes do Flash; depois, o que a fila
 * já tinha que não é Gemini (o modelo local, os grátis do OpenRouter), na mesma ordem. Pura.
 */
export function filaDoHermes(principal: string, { flash, lite }: Modelos, semCota: (m: string) => boolean, existente: ItemDaFila[]): ItemDaFila[] {
  const geminis = [...lite, ...flash].filter((m, i, l) => m !== principal && !semCota(m) && l.indexOf(m) === i).slice(0, 4);
  const resto = existente.filter((f) => f.provider !== "gemini" && f.provider && f.model);
  return [...geminis.map((model) => ({ provider: "gemini", model })), ...resto];
}

/** A ordem de tentativa: a preferência, com quem falhou na medição por último. Pura. */
export function ordemDeTentativa(preferencia: string[], ms: Map<string, number | null> | undefined): string[] {
  if (!ms) return preferencia;
  return [...preferencia.filter((m) => ms.get(m) !== null), ...preferencia.filter((m) => ms.get(m) === null)];
}

export type Mensagem = { papel: "user" | "model"; texto: string; imagem?: { mime: string; base64: string } };

export type PedidoGemini = {
  mensagens: Mensagem[];
  sistema?: string;
  /** Esquema (subconjunto OpenAPI) → a resposta vem em JSON nesse formato. */
  esquema?: object;
  temperatura?: number;
  maxTokens?: number;
  prazoMs?: number;
  /** Tarefa simples: começa pelo Flash-Lite. */
  leve?: boolean;
  sinal?: AbortSignal;
  /** 26/10: pesquisa no Google antes de responder (grounding); as fontes voltam em `fontes`. */
  buscar?: boolean;
  /** 27/11: também abre as páginas (`url_context`): o número que está NO site agora, não o trecho da busca. */
  lerPaginas?: boolean;
  /** 11/11: raciocínio baixo nos modelos 3.x (as telas: mais rápido, a qualidade não muda). */
  pensamento?: "baixo";
  /** 21/12: recebe o texto inteiro até aqui, a cada pedaço (as telas aparecem aos poucos). */
  aoPedaco?: (ateAqui: string) => void;
};

export type FonteGemini = { titulo: string; url: string };

/** As fontes do grounding: o título é o site (o endereço é o redirecionador do Google). Pura. */
export function fontesDoGrounding(meta: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } | undefined, maximo = 4): FonteGemini[] {
  const fontes: FonteGemini[] = [];
  const vistos = new Set<string>();
  for (const c of meta?.groundingChunks ?? []) {
    const url = c.web?.uri, titulo = (c.web?.title ?? "").trim();
    if (!url || !/^https?:/.test(url)) continue;
    const chave = titulo || url;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    fontes.push({ titulo: titulo || "fonte", url });
    if (fontes.length >= maximo) break;
  }
  return fontes;
}

/** Modelo que acabou de travar ou dar erro do servidor vai para o fim da fila por uns minutos. */
const ENGASGO_MS = 3 * 60_000;
const engasgados = new Map<string, number>();
const engasgado = (m: string) => (engasgados.get(m) ?? 0) > Date.now();

/** Gera. `null` = sem chave ou nenhum modelo respondeu. */
export async function gerarGemini(p: PedidoGemini, busca: Busca = fetch, chave = getGeminiKey()): Promise<{ texto: string; modelo: string; fontes: FonteGemini[] } | null> {
  if (!chave) return null;
  const comBusca = !!(p.buscar || p.lerPaginas);
  if (comBusca && buscaDoGoogleNegada()) return null;
  const { flash, lite } = await modelosGemini(chave, busca);
  const medido = velocidade?.chave === chave ? velocidade.ms : undefined;
  // Esgotado hoje conta como falha (vai para o fim), mesmo sem medição.
  const ms = new Map(medido ?? []);
  for (const m of [...flash, ...lite]) if (cotaEsgotada(m)) ms.set(m, null);
  const todos = ordemDeTentativa(p.leve ? [...ordenarPorVelocidade(lite, ms), ...ordenarPorVelocidade(flash, ms)] : [...ordenarPorVelocidade(flash, ms), ...ordenarPorVelocidade(lite, ms)], ms);
  // 09/11: sem cota (do dia ou numa pausa de 429) nem entra — ia para o fim, mas com três
  // tentativas no máximo ainda gastava uma ou duas antes de desistir.
  // 25/12: na busca há reserva pronta: Gemini que acabou de travar nem é tentado; com todos travados, reserva direto.
  const comCota = todos.filter((m) => !cotaEsgotada(m) && !(comBusca && engasgado(m))).sort((a, b) => Number(engasgado(a)) - Number(engasgado(b)));
  // 25/11: nenhum com cota → direto para a reserva de quem chamou, sem três tentativas perdidas.
  // 21/12: os Flash costumam travar juntos (medido: três mudos por 40 s enquanto o Lite respondia em
  // 3 s). Sem um Lite entre os três, ele entra em segundo.
  const reservaLeve = comCota.slice(0, 3).some((m) => lite.includes(m)) ? undefined : comCota.find((m) => lite.includes(m));
  const ordem = (reservaLeve ? [comCota[0], reservaLeve, comCota[1]] : comCota.slice(0, 3)).filter(Boolean);
  for (const modelo of ordem) {
    if (p.sinal?.aborted) return null;
    const corpo = {
      ...(p.sistema ? { systemInstruction: { parts: [{ text: p.sistema }] } } : {}),
      contents: p.mensagens.map((m) => ({ role: m.papel, parts: [{ text: m.texto }, ...(m.imagem ? [{ inlineData: { mimeType: m.imagem.mime, data: m.imagem.base64 } }] : [])] })),
      ...(comBusca ? { tools: [...(p.lerPaginas ? [{ url_context: {} }] : []), { google_search: {} }] } : {}),
      generationConfig: {
        temperature: p.temperatura ?? 0.3,
        maxOutputTokens: p.maxTokens ?? 8192,
        ...(p.esquema ? { responseMimeType: "application/json", responseSchema: p.esquema } : {}),
        // 2.5: sem "pensar" (é o que dá a velocidade; as tarefas aqui não precisam).
        ...(/^gemini-2\.5-flash/.test(modelo) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        // 11/11: o 3.x pensa por padrão; quem pede `pensamento: "baixo"` (as telas) corta isso.
        ...(p.pensamento === "baixo" && !/^gemini-[12]\b/.test(modelo) ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
      },
    };
    // 21/12: em pedaços dá para saber cedo que o modelo não vem: mudo por 7 s, vai o próximo.
    const mudo = new AbortController();
    const relogio = p.aoPedaco ? setTimeout(() => mudo.abort(new Error("sem o primeiro pedaço em 7 s")), 7_000) : undefined;
    const sinais = [AbortSignal.timeout(p.prazoMs ?? 45_000), mudo.signal, ...(p.sinal ? [p.sinal] : [])];
    try {
      const r = await busca(`${BASE}/models/${modelo}:${p.aoPedaco ? "streamGenerateContent?alt=sse" : "generateContent"}`, {
        method: "POST",
        headers: { "x-goog-api-key": chave, "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
        signal: AbortSignal.any(sinais),
      });
      if (!r.ok) {
        // 21/12: 429 com a busca do Google é a busca fora do plano, não o modelo sem cota: o modelo
        // continua valendo para conversa, e a pesquisa vai na hora para a do próprio app.
        if (comBusca && r.status === 429) {
          negarBuscaDoGoogle();
          console.warn(`[gemini] busca do Google recusada (${modelo}); por 14 dias a pesquisa é a do app`);
          return null;
        }
        registrarUsoGemini("texto", modelo, r.status, await r.text().catch(() => ""));
        if (r.status === 404) marcarSumido(modelo);
        if (r.status >= 500) engasgados.set(modelo, Date.now() + ENGASGO_MS);
        if (comBusca && r.status >= 500) return null;
        console.warn(`[gemini] ${modelo} respondeu ${r.status}; tentando o próximo`);
        continue;
      }
      registrarUsoGemini("texto", modelo, r.status);
      if (p.aoPedaco) {
        const aoPedaco = p.aoPedaco;
        const inteiro = (await juntarPedacos(r, (t) => { clearTimeout(relogio); aoPedaco(t); })).trim();
        if (!inteiro) { console.warn(`[gemini] ${modelo} sem texto`); continue; }
        return { texto: inteiro, modelo, fontes: [] };
      }
      const j = await r.json() as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string; groundingMetadata?: Parameters<typeof fontesDoGrounding>[0] }[] };
      const c = j.candidates?.[0];
      const texto = (c?.content?.parts ?? []).map((x) => x.text ?? "").join("").trim();
      if (!texto) { console.warn(`[gemini] ${modelo} sem texto (${c?.finishReason ?? "?"})`); continue; }
      return { texto, modelo, fontes: fontesDoGrounding(c?.groundingMetadata) };
    } catch (e) {
      if (p.sinal?.aborted) return null;
      engasgados.set(modelo, Date.now() + ENGASGO_MS);
      console.warn(`[gemini] ${modelo} falhou:`, e instanceof Error ? e.message : e);
      // Eram três esperas de 30 a 40 s antes da reserva.
      if (comBusca) return null;
    } finally { clearTimeout(relogio); }
  }
  return null;
}

/** A resposta em pedaços (SSE): junta o texto e avisa a cada um. */
async function juntarPedacos(r: Response, aoPedaco: (ateAqui: string) => void): Promise<string> {
  if (!r.body) return "";
  const dec = new TextDecoder();
  let resto = "", texto = "";
  for await (const pedaco of r.body as unknown as AsyncIterable<Uint8Array>) {
    resto += dec.decode(pedaco, { stream: true });
    const linhas = resto.split(/\r?\n/);
    resto = linhas.pop() ?? "";
    let novo = "";
    for (const l of linhas) {
      if (!l.startsWith("data:")) continue;
      try {
        const j = JSON.parse(l.slice(5)) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
        for (const x of j.candidates?.[0]?.content?.parts ?? []) if (!x.thought) novo += x.text ?? "";
      } catch { /* linha que não é JSON */ }
    }
    if (novo) { texto += novo; aoPedaco(texto); }
  }
  return texto;
}

/** Só para os testes. */
export function zerarListaGemini(): void {
  lista = null;
  velocidade = null;
  sumidos.clear();
  engasgados.clear();
}
