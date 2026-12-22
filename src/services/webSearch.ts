import { getApiKey, getConfig, getGeminiKey } from "../main/config";
import { gerarGemini } from "./gemini";
import { callChat } from "./llm";
import { apiKeyError, networkError } from "./errors";
import { canalAtual, Fonte, registrarFontes } from "./contextoComando";
import { pedeAtualidade } from "./atualidade";
import { pesquisarEResponder } from "./pesquisa";
import type { Canal } from "./estiloResposta";

/**
 * Busca na web.
 *
 * 21/12: quem pesquisa é o próprio app (`pesquisa.ts`), sem chave obrigatória. A Groq com o
 * navegador dela, descrita abaixo, ficou de reserva.
 *
 * 🔴 Até setembro de 2026 isso era o `groq/compound-mini`, que pesquisava sem precisar de
 * ferramenta. Em 28/09 ele sumiu do catálogo. Hoje a busca é o `gpt-oss` com a ferramenta
 * embutida `browser_search` (declarada em `tools`, executada no servidor da Groq). Se o
 * modelo configurado ainda for um `compound`, ele vai sem a ferramenta, como antes.
 */

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

const SEARCH_SYSTEM_PROMPT = `Você responde perguntas pesquisando na web, para um assistente de voz em português do Brasil.

Sua resposta vai ser LIDA EM VOZ ALTA. Portanto:
- Responda em 1 a 3 frases, direto ao ponto, já com a informação encontrada.
- Nada de markdown, listas, títulos, links ou citações de fonte.
- Números, datas e dinheiro em algarismos (21 de dezembro, R$ 5 mil): a resposta também aparece escrita.
- Se a busca não achar, diga isso em uma frase em vez de inventar.`;

// Bloco 131: no chat escrito a busca pode responder como chat — com as fontes em chips
// embaixo (o que se elogia no Perplexity). Tabela não: o celular não desenha.
const SEARCH_PROMPT_TEXTO = `Você responde perguntas pesquisando na web, para um assistente em português do Brasil. A resposta aparece ESCRITA num chat.
- Comece pela resposta direta (o número, a data, o fato), depois o contexto que importa, em poucas linhas.
- Markdown simples é bem-vindo (negrito, listas curtas). Nada de tabelas, títulos ou marcadores de citação — as fontes aparecem à parte.
- Diga de quando é a informação quando isso importar (cotação, placar, previsão).
- Se a busca não achar, diga isso em uma frase em vez de inventar.`;

type FerramentaExecutada = { type?: string; search_results?: { results?: { title?: string; url?: string }[] } };

/**
 * As fontes de verdade de uma busca (bloco 131). Pura, para teste.
 *
 * O `browser_search` devolve a lista do buscador e, depois, cada página que o modelo
 * ABRIU (`browser.open`). As abertas são as que ele leu — vêm primeiro; o título bom
 * vem da lista do buscador (o da página aberta é "site - viewing lines [0 - 69]").
 */
export function extrairFontes(executadas: FerramentaExecutada[] | undefined, maximo = 4): Fonte[] {
  const lista = executadas ?? [];
  const titulos = new Map<string, string>();
  for (const t of lista) if (t.type === "browser_search") for (const r of t.search_results?.results ?? []) if (r.url && r.title) titulos.set(r.url, r.title);
  const abertas = lista.filter(t => t.type === "browser.open").flatMap(t => t.search_results?.results ?? []).map(r => r.url).filter((u): u is string => Boolean(u));
  const buscadas = [...titulos.keys()];
  const fontes: Fonte[] = [];
  const hosts = new Set<string>();
  for (const url of [...abertas, ...buscadas]) {
    let host = "";
    try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { continue; }
    if (!/^https?:/.test(url) || hosts.has(host)) continue;
    hosts.add(host);
    fontes.push({ titulo: titulos.get(url) ?? host, url });
    if (fontes.length >= maximo) break;
  }
  return fontes;
}

/** Tira as marcas de citação do gpt-oss ("【0†L6-L11】") — as fontes vão à parte. */
export function limparCitacoes(texto: string): string {
  return texto.replace(/\s*【[^】]*】/g, "").replace(/[ \t]+\n/g, "\n").trim();
}

/**
 * 27/11 (o dono: "o PortWatch tá marcando 91,3%, não 86,7%"): a Ely respondia número de site pelo
 * trecho velho de uma busca. `lerSite` abre a página de verdade (Gemini com `url_context`, achando o
 * endereço pelo Google quando ele só disse o nome) e responde com o que está nela agora.
 */
export const LER_SITE_PROMPT = `Você abre páginas da web para um assistente em português do Brasil.
- Ache a página certa (pelo endereço, ou pelo nome do site no Google) e ABRA a página: leia o que está nela agora.
- Responda a pergunta com o número, o status ou o texto exato da página, e diga de qual site veio.
- Nunca responda pelo resumo de um resultado de busca, nem por notícia sobre o site: só pelo que a página mostra.
- Se não conseguir abrir a página, diga isso em uma frase; não invente nem estime.
- Curto, sem markdown.`;

/**
 * 27/11: o pedido quer que ela ABRA um site ("entra no portwatch", "entra aí e me diz", "segundo o
 * X", "de acordo com o X", "no site do X")? Devolve o nome do site quando ele disse, ou `site: null`
 * quando é "entra aí" (o site está na busca). `null` = não é pedido de site. O modelo do Hermes nem
 * sempre escolhe `ler_site`; a `buscar_na_web` usa isto para abrir as páginas mesmo assim. Pura.
 */
export function siteDoPedido(pedido: string): { site: string | null } | null {
  const t = pedido.toLowerCase();
  const nome = /(?:\bsegundo|\bde acordo com|\bconforme|\bno site d[oa]|\bna p[aá]gina d[oa]|\b(?:entr[ae]|abr[ae]|olh[ae]|vej[ao]|v[eê]|confer[ea]|chec[ao]|d[aá] uma olhada)\s+(?:no site d[oa]\s+|no|na|em|o|a))\s+(?:(?:o|a|os|as)\s+)?(?:site\s+(?:d[oa]\s+)?)?([\w][\w.-]*\.[a-z]{2,}(?:\/\S*)?|[a-z0-9][\w-]{2,})/i.exec(t);
  const ignorar = /^(pc|computador|celular|spotify|youtube|chrome|navegador|app|aplicativo|programa|jogo|tela|arquivo|pasta|whatsapp|google|internet|meu|minha|seu|sua|ele|ela|isso|esse|essa)$/;
  if (nome && !ignorar.test(nome[1])) return { site: nome[1] };
  if (/\b(entr[ae]|abr[ae]|olh[ae]|confer[ea]|chec[ao])\s+(a[ií]|l[aá])(?![a-zà-ú])|\bno site\b|\bna p[aá]gina\b/.test(t)) return { site: null };
  return null;
}

export async function lerSite(site: string, pergunta: string): Promise<string> {
  if (!getGeminiKey()) return searchWeb(`${pergunta} ${site}`);
  const t0 = Date.now();
  const data = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const r = await gerarGemini({
    sistema: `${LER_SITE_PROMPT}\nHoje é ${data}.`,
    mensagens: [{ papel: "user", texto: `Site: ${site}\nPergunta: ${pergunta || "o que a página mostra agora?"}` }],
    lerPaginas: true, temperatura: 0.1, maxTokens: 1024, prazoMs: 40_000,
  }).catch(() => null);
  if (r?.texto) {
    console.log(`[site] Gemini leu em ${Date.now() - t0} ms, ${r.fontes.length} fonte(s) (${r.modelo})`);
    registrarFontes(r.fontes);
    return canalAtual() === "voz" ? r.texto.replace(/\*\*/g, "") : r.texto;
  }
  // 27/11: sem o Gemini (cota), abre a página num navegador escondido e a Groq lê o texto montado.
  const viaNavegador = await lerSiteNoNavegador(site, pergunta).catch((e) => { console.warn("[site] navegador não leu:", e instanceof Error ? e.message : e); return null; });
  if (viaNavegador) return viaNavegador;
  console.warn("[site] não consegui abrir a página; indo pela busca");
  return searchWeb(`${pergunta} ${site}`);
}

async function lerSiteNoNavegador(site: string, pergunta: string): Promise<string | null> {
  const t0 = Date.now();
  const { acharEnderecos, textoRenderizado } = await import("./leitorRenderizado");
  const urls = await acharEnderecos(site, pergunta);
  if (!urls.length) { console.warn("[site] não achei o endereço de", site); return null; }
  const lidas = (await Promise.all(urls.map((u) => textoRenderizado(u).catch((e) => { console.warn(`[site] ${u}:`, e instanceof Error ? e.message : e); return null; }))))
    .filter((p): p is NonNullable<typeof p> => !!p);
  if (!lidas.length) return null;
  const varias = lidas.length > 1;
  const sistema = `${LER_SITE_PROMPT}\nO texto abaixo é o que ${varias ? "cada página mostra" : "a página mostra"} AGORA, já aberta. Responda só por ele.`
    + (varias ? " São sites diferentes com nome parecido: se o número for igual, diga uma vez; se divergir, diga o de cada um com o domínio, curto." : "");
  const paginas = lidas.map((p) => `PÁGINA: ${p.titulo} (${new URL(p.url).hostname})\n${p.texto.slice(0, varias ? 6000 : 15_000)}`).join("\n\n---\n\n");
  const messages = [
    { role: "system" as const, content: sistema },
    { role: "user" as const, content: `${paginas}\n\nPERGUNTA: ${pergunta}` },
  ];
  const { cabeNoLimite, estimarTokens, naCadeia } = await import("./cadeia");
  const tam = estimarTokens(messages) + 700;
  const resposta = (await naCadeia("conversa", (elo) => callChat({ provider: elo.provider, model: elo.model, soLocal: elo.provider === "ollama", messages, temperature: 0.1, maxTokens: 700, timeoutMs: 20_000, esforco: "low" }), { pular: (elo) => !cabeNoLimite(elo, tam) })).valor.trim();
  if (!resposta) return null;
  console.log(`[site] navegador leu ${lidas.map((p) => new URL(p.url).hostname).join(", ")} em ${Date.now() - t0} ms`);
  registrarFontes(lidas.map((p) => ({ titulo: p.titulo || new URL(p.url).hostname, url: p.url })));
  return canalAtual() === "voz" ? resposta.replace(/\*\*/g, "") : resposta;
}

/**
 * 01/12: a Groq com a busca do navegador dela (gpt-oss + browser_search), para quem precisa de
 * dados conferidos na internet num formato próprio (as fichas dos planos). Devolve o texto cru.
 */
export async function groqComBusca(prompt: string, maxTokens = 6000, modelo?: string): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) throw apiKeyError();
  const cfg = getConfig();
  const m = modelo ?? cfg.searchModel;
  const res = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: m,
      messages: [{ role: "user", content: prompt }],
      ...(m.startsWith("groq/compound") ? {} : { tools: [{ type: "browser_search" }], tool_choice: "required" }),
      temperature: 0.2,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(45_000),
  });
  // Cota do modelo grande acabou (por minuto ou do dia): o menor tem a cota dele.
  if (res.status === 429 && !modelo && m !== "openai/gpt-oss-20b") return groqComBusca(prompt, maxTokens, "openai/gpt-oss-20b");
  if (!res.ok) throw networkError(`Busca HTTP ${res.status} ${await safeText(res)}`);
  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}

/** 21/12: a mesma pergunta em meia hora não pesquisa de novo. */
const CACHE_MS = 30 * 60_000;
const cache = new Map<string, { em: number; texto: string; fontes: Fonte[] }>();
function guardar(chave: string, texto: string, fontes: Fonte[]): string {
  cache.set(chave, { em: Date.now(), texto, fontes });
  if (cache.size > 40) cache.delete(cache.keys().next().value as string);
  registrarFontes(fontes);
  return texto;
}

/**
 * Pesquisa e responde. 21/12: primeiro a pesquisa do próprio app (`pesquisa.ts`), que não depende da
 * cota de busca de ninguém; depois o Gemini (se a busca do Google voltar ao plano dele), a Groq com
 * o navegador dela e o Hermes, se estiver de pé. `fundo` = briefing e vigias (não gastam a cota da conversa).
 */
export async function searchWeb(query: string, op: { fundo?: boolean; noticias?: boolean; consulta?: string } = {}): Promise<string> {
  const canal = canalAtual();
  const chave = `${canal}|${query.trim().toLowerCase()}`;
  const guardada = cache.get(chave);
  if (guardada && Date.now() - guardada.em < CACHE_MS) { registrarFontes(guardada.fontes); return guardada.texto; }
  const sistema = canal === "texto" ? SEARCH_PROMPT_TEXTO : SEARCH_SYSTEM_PROMPT;
  const t0 = Date.now();
  const propria = await pesquisarEResponder({ sistema, pergunta: query, recente: op.fundo || pedeAtualidade(query), fundo: op.fundo, noticias: op.noticias, ...(op.consulta ? { consultas: [op.consulta] } : {}) })
    .catch((e) => { console.warn("[busca] a pesquisa do app falhou:", e instanceof Error ? e.message : e); return null; });
  if (propria?.texto) {
    console.log(`[busca] app em ${Date.now() - t0} ms, ${propria.fontes.length} fonte(s) (${propria.modelo})`);
    return guardar(chave, canal === "voz" ? propria.texto.replace(/\*\*/g, "") : propria.texto, propria.fontes);
  }
  if (getGeminiKey()) {
    const data = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const r = await gerarGemini({
      sistema: `${sistema}\nHoje é ${data}. Pesquise antes de responder.`,
      mensagens: [{ papel: "user", texto: query }],
      buscar: true, temperatura: 0.3, maxTokens: 2048, prazoMs: 30_000,
    }).catch(() => null);
    if (r?.texto) {
      console.log(`[busca] Gemini em ${Date.now() - t0} ms, ${r.fontes.length} fonte(s) (${r.modelo})`);
      return guardar(chave, canal === "voz" ? r.texto.replace(/\*\*/g, "") : r.texto, r.fontes);
    }
  }
  try { return await buscaDaGroq(query, canal); }
  catch (e) {
    const { hermesPronto, pesquisarViaHermes } = await import("./hermes/cerebro");
    const h = hermesPronto() ? await pesquisarViaHermes(query, canal).catch(() => null) : null;
    if (h?.texto) return guardar(chave, h.texto, h.fontes);
    throw e;
  }
}

async function buscaDaGroq(query: string, canal: Canal): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) throw apiKeyError();
  const cfg = getConfig();

  let res: Response;
  try {
    res = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: cfg.searchModel,
        messages: [
          { role: "system", content: canal === "texto" ? SEARCH_PROMPT_TEXTO : SEARCH_SYSTEM_PROMPT },
          { role: "user", content: query },
        ],
        ...(cfg.searchModel.startsWith("groq/compound") ? {} : { tools: [{ type: "browser_search" }], tool_choice: "required" }),
        temperature: 0.3,
        // Folgado: o gpt-oss raciocina antes de responder e o raciocínio conta no teto.
        max_tokens: 2000,
      }),
      // Generoso: o modelo faz buscas de verdade antes de responder, então demora bem
      // mais que uma chamada de texto comum.
      signal: AbortSignal.timeout(60_000),
    });
  } catch (e) {
    throw networkError(String(e));
  }

  if (res.status === 401) throw apiKeyError();
  if (!res.ok) {
    if (res.status === 429) {
      return "Minha ferramenta de pesquisa atingiu o limite de consultas por minuto. Aguarde um pouquinho e pergunte de novo!";
    }
    throw networkError(`Busca HTTP ${res.status} ${await safeText(res)}`);
  }

  const data = await res.json() as {
    choices?: { message?: { content?: string; executed_tools?: (FerramentaExecutada & { type: string })[] } }[];
  };
  const message = data.choices?.[0]?.message;
  let answer = limparCitacoes(message?.content ?? "");
  // Na voz o markdown que escapar seria lido como "asterisco asterisco".
  if (canal === "voz") answer = answer.replace(/\*\*/g, "");

  if (!message?.executed_tools?.some(t => /search/.test(t.type))) {
    console.warn("[busca] o modelo respondeu sem pesquisar — resposta pode estar desatualizada");
  }
  registrarFontes(extrairFontes(message?.executed_tools));

  return answer || "Não achei nada sobre isso.";
}

async function safeText(res: Response): Promise<string> {
  try { return (await res.text()).slice(0, 300); } catch { return ""; }
}

