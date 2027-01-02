import { JEITO_CURTO } from "./estiloResposta";
import { getConfig, getGeminiKey } from "../main/config";
import { buildMemoryBlock } from "./memoryStore";
import type { DefinicaoDeFerramenta } from "./llm";
import { vozGeminiValida } from "./vozGemini";
import { FONTES_EXTERNAS } from "./politicaFerramentas";
import { falaDele, FERRAMENTAS_DO_LUME, ferramentaDoLume, INSTRUCOES_DO_LUME } from "./lume/aoVivo";

/**
 * Voz ao vivo com o Gemini Live no PC (10/12): fala por cima, resposta na hora. A sessão roda no
 * dashboard (microfone com cancelamento de eco do Chromium + WebSocket do Gemini + alto-falante);
 * aqui só o que ela precisa para começar. Sem chave ou sem modelo ao vivo, o live antigo vale.
 * Sem ver a tela (o dono pediu). 21/12: mexe no PC com uma lista curta de ferramentas, pelas mesmas
 * confirmações do resto (`agente.executarComPolitica`); a pesquisa é a do app, porque a do Google
 * não vem no plano grátis.
 */

/** O que dá para pedir no ao vivo. Curta de propósito: cada ferramenta a mais atrasa a resposta. */
export const FERRAMENTAS_DO_AO_VIVO = [
  "abrir_programa", "fechar_programa", "abrir_site", "janela", "volume", "midia", "tocar_musica", "tocando_agora",
  "adicionar_na_lista", "ver_lista", "criar_lembrete", "lembretes", "criar_timer", "ver_tarefas", "concluir_tarefa",
  "digitar_no_pc", "usar_o_pc", "treino_de_hoje", "marcar_treino", "clima", "painel_do_dia", "hora_em", "buscar_na_web", "criar_documento", "meus_jogos",
];

/** O esquema no formato que o Gemini aceita (ele recusa campos de JSON Schema que não conhece). Pura. */
export function declaracoesDoAoVivo(todas: DefinicaoDeFerramenta[]): { name: string; description: string; parameters?: object }[] {
  const limpar = (x: unknown): unknown => {
    if (!x || typeof x !== "object") return x;
    const o = x as Record<string, unknown>;
    const saida: Record<string, unknown> = {};
    for (const k of ["type", "description", "enum", "required"]) if (o[k] !== undefined) saida[k] = o[k];
    if (o.items) saida.items = limpar(o.items);
    if (o.properties) saida.properties = Object.fromEntries(Object.entries(o.properties as object).map(([k, v]) => [k, limpar(v)]));
    return saida;
  };
  return todas.filter((d) => FERRAMENTAS_DO_AO_VIVO.includes(d.name)).map((d) => {
    const temCampos = Object.keys((d.parameters as { properties?: object })?.properties ?? {}).length > 0;
    return { name: d.name, description: d.description, ...(temCampos ? { parameters: limpar(d.parameters) as object } : {}) };
  });
}

/**
 * Roda uma ferramenta pedida no ao vivo. `ouvido` é o que ELE falou (a transcrição), e é por ele que
 * a política decide. Pergunta de confirmação: quem responde é a fala dele (`responderAoVivo`), nunca
 * o modelo.
 */
let leuDeFora = false;
type Feito = { resultado: string; pergunta?: boolean };
export async function comPressa(feito: Promise<Feito>, ms: number): Promise<Feito> {
  let relogio: NodeJS.Timeout | undefined;
  const cedo = new Promise<Feito>((r) => { relogio = setTimeout(() => r({ resultado: "Comecei e ainda estou fazendo; ele está vendo o cursor. Diga só que está fazendo. Se ele corrigir, chame usar_o_pc com a correção." }), ms); });
  feito.catch(() => {}); // se falhar depois da pressa, a cápsula já mostra
  try { return await Promise.race([feito, cedo]); } finally { clearTimeout(relogio); }
}
export async function ferramentaDoAoVivo(nome: string, args: Record<string, unknown>, ouvido: string): Promise<{ resultado: string; pergunta?: boolean }> {
  if (nome.startsWith("lume_")) return ferramentaDoLume(nome, args ?? {}, ouvido);
  if (!FERRAMENTAS_DO_AO_VIVO.includes(nome)) return { resultado: "Isso não dá para fazer no ao vivo; peça no chat." };
  const { executarComPolitica } = await import("./agente");
  try {
    const feito = executarComPolitica(nome, args ?? {}, leuDeFora, ouvido);
    // A conversa espera a ferramenta: o Lume passou de 6 s, ela segue falando e a cápsula mostra o fim.
    const r = nome === "usar_o_pc" ? await comPressa(feito, 6_000) : await feito;
    if (FONTES_EXTERNAS.has(nome)) leuDeFora = true;
    return { resultado: r.resultado.slice(0, 3000), pergunta: r.pergunta };
  } catch (e) { return { resultado: `Não consegui: ${e instanceof Error ? e.message : String(e)}` }; }
}

/** A fala dele depois de uma pergunta: "sim" executa. `null` = não era resposta. */
export async function responderAoVivo(ouvido: string): Promise<string | null> {
  const doLume = falaDele(ouvido);
  if (doLume) return doLume;
  const { haConfirmacaoPendente, responderConfirmacao } = await import("./confirmacao");
  return haConfirmacaoPendente() ? responderConfirmacao(ouvido) : null;
}

/**
 * Os modelos de conversa ao vivo, do melhor ao pior: `gemini-live-N` (o nome novo, sem a versão do
 * Gemini) e depois os antigos, com áudio nativo na frente. O de tradução e o de transcrição não conversam, e o "thinking" recusa a conexão de quem não manda o nível (02/01). Pura.
 */
export function modelosLive(modelos: { name: string; supportedGenerationMethods?: string[] }[]): string[] {
  const vivos = modelos.filter((m) => m.supportedGenerationMethods?.includes("bidiGenerateContent")).map((m) => m.name.replace(/^models\//, "")).filter((n) => !/translat|transcri|thinking/.test(n));
  const nota = (n: string) => {
    const novo = /^gemini-live-(\d+(?:\.\d+)?)/.exec(n)?.[1];
    return (novo ? 1000 + parseFloat(novo) * 10 : parseFloat(/gemini-(\d+(?:\.\d+)?)/.exec(n)?.[1] ?? "0") * 10) + (/native-audio/.test(n) ? 2 : 0) + (/preview|exp/.test(n) ? 0 : 1);
  };
  return vivos.sort((a, b) => nota(b) - nota(a));
}

let cache: { chave: string; modelos: string[] } | null = null;
/** Modelo que recusou (cota, nome antigo): fica de fora por uma hora. */
const recusados = new Map<string, number>();

/** Com quem é a conversa: a Ely (padrão) ou o Lume, no PC ou no celular. */
export interface QuemFala { lume?: boolean; celular?: boolean }
export async function modeloDoAoVivo(serve: (modelo: string) => boolean = () => true): Promise<{ chave: string; modelo: string } | null> {
  const chave = getGeminiKey();
  if (!chave) return null;
  if (!cache || cache.chave !== chave) {
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": chave }, signal: AbortSignal.timeout(10_000) });
      const modelos = modelosLive(((await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] }).models ?? []);
      if (!modelos.length) return null;
      cache = { chave, modelos };
    } catch { return null; }
  }
  const modelo = cache.modelos.find((m) => (recusados.get(m) ?? 0) < Date.now() && serve(m));
  return modelo ? { chave, modelo } : null;
}
export async function configDoAoVivo(quem: QuemFala = {}): Promise<{ chave: string; modelo: string; sistema: string; voz: string; ferramentas: ReturnType<typeof declaracoesDoAoVivo> } | null> {
  const m = await modeloDoAoVivo(); if (!m) return null;
  return { ...m, voz: vozGeminiValida(getConfig().vozGemini), ...(await instrucoesDoAoVivo(quem)) };
}

/**
 * O que a sessão precisa saber do PC: as regras e as ferramentas. 22/12: separado porque o ao vivo do
 * celular roda lá (com a chave de lá) e só busca isto aqui. Chamado na largada da conversa.
 */
export async function instrucoesDoAoVivo(quem: QuemFala = {}): Promise<{ sistema: string; ferramentas: ReturnType<typeof declaracoesDoAoVivo> }> {
  leuDeFora = false;
  const { definicoesDeFerramentas } = await import("./ferramentas");
  const sistema = [
    "Você é a Ely, assistente pessoal do dono, em português do Brasil. Conversa por voz ao vivo: frases curtas e naturais, calorosas, sem listas nem markdown.",
    JEITO_CURTO,
    "Você mexe no PC dele pelas ferramentas: use-as na hora, sem anunciar antes, e só diga que fez depois do resultado. Nunca diga que fez algo sem chamar a ferramenta.",
    "Pediu para digitar ou escrever em algum lugar do PC: digitar_no_pc com o texto exato, na hora, sem perguntar onde — é no campo que já está aberto.",
    quem.lume ? INSTRUCOES_DO_LUME : "Pediu para clicar, preencher, mudar um ajuste ou fazer algo dentro de um programa ou site: usar_o_pc com o pedido inteiro.",
    "Algo atual (notícia, preço, placar, data recente): buscar_na_web antes de responder, e diga de quando é a informação. Criar documento, planilha ou site: criar_documento.",
    "Se o resultado for uma pergunta de confirmação, repita a pergunta e espere: quem confirma é ele, falando.",
    buildMemoryBlock(""),
  ].filter(Boolean).join("\n");
  const daEly = declaracoesDoAoVivo(definicoesDeFerramentas());
  return { sistema, ferramentas: quem.lume ? [...FERRAMENTAS_DO_LUME(quem.celular === true), ...daEly.filter((d) => d.name !== "usar_o_pc")] : daEly };
}

/** Uma ferramenta pedida no ao vivo do celular: o que abre em app (música, site) volta para abrir lá. */
export async function ferramentaPeloCelular(nome: string, args: Record<string, unknown>, ouvido: string): Promise<{ resultado: string; pergunta?: boolean; abrir?: unknown }> {
  const { aberturaDoPedido, comContexto } = await import("./contextoComando");
  return comContexto("voz", async () => {
    const r = await ferramentaDoAoVivo(nome, args, ouvido);
    const abrir = aberturaDoPedido();
    return { ...r, ...(abrir ? { abrir } : {}) };
  }, ouvido, "celular", true);
}

/** O modelo recusou: num 404 fica de fora uma hora e a lista é lida de novo; sem cota, 5 minutos (o limite é por minuto, medido em 02/01), e o próximo entra na hora. */
export function esquecerModeloLive(modelo?: string, semCota = false): void {
  if (modelo) recusados.set(modelo, Date.now() + (semCota ? 5 : 60) * 60_000);
  if (!semCota) cache = null;
}

/**
 * Teste de ponta a ponta sem microfone (bancada, `node scripts/medirProvedores.mjs --aovivo`):
 * abre a sessão, manda "oi" em texto e mede quanto tempo até o primeiro pedaço de áudio.
 */
export async function testarAoVivo(pedido = "Oi, Ely! Responde só: tudo certo.", quem: QuemFala = {}, aviso = ""): Promise<{ ok: boolean; modelo?: string; ferramentas?: string[]; msSetup?: number; msPrimeiroAudio?: number; transcricao?: string; doAviso?: string; erro?: string }> {
  const cfg = await configDoAoVivo(quem);
  if (!cfg) return { ok: false, erro: "sem chave do Gemini ou sem modelo ao vivo" };
  const t0 = Date.now();
  return await new Promise((ok) => {
    let msSetup: number | undefined, msAudio: number | undefined, texto = "", antesDoAviso = "";
    const usadas: string[] = [];
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(cfg.chave)}`);
    const fim = (r: Awaited<ReturnType<typeof testarAoVivo>>) => { clearTimeout(prazo); try { ws.close(1000); } catch { /* */ } ok(r); };
    const prazo = setTimeout(() => fim({ ok: false, modelo: cfg.modelo, msSetup, erro: "sem resposta em 20 s" }), 20_000);
    ws.onopen = () => ws.send(JSON.stringify({ setup: {
      model: `models/${cfg.modelo}`,
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voz } } } },
      systemInstruction: { parts: [{ text: cfg.sistema }] },
      tools: [{ functionDeclarations: cfg.ferramentas }],
      outputAudioTranscription: {}, sessionResumption: {}, contextWindowCompression: { slidingWindow: {} },
    } }));
    ws.onmessage = async (ev) => {
      let j: { setupComplete?: unknown; toolCall?: { functionCalls?: { id?: string; name: string; args?: Record<string, unknown> }[] }; serverContent?: { modelTurn?: { parts?: { inlineData?: { data?: string } }[] }; outputTranscription?: { text?: string }; turnComplete?: boolean } };
      try { j = JSON.parse(typeof ev.data === "string" ? ev.data : await (ev.data as Blob).text()); } catch { return; }
      if (j.setupComplete) {
        msSetup = Date.now() - t0;
        ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: pedido }] }], turnComplete: true } }));
        return;
      }
      if (j.toolCall?.functionCalls?.length) {
        const respostas = [];
        for (const c of j.toolCall.functionCalls) { usadas.push(c.name); respostas.push({ id: c.id, name: c.name, response: { result: (await ferramentaDoAoVivo(c.name, c.args ?? {}, pedido)).resultado } }); }
        ws.send(JSON.stringify({ toolResponse: { functionResponses: respostas } }));
        return;
      }
      const sc = j.serverContent;
      if (sc?.outputTranscription?.text) texto += sc.outputTranscription.text;
      if (msAudio === undefined && sc?.modelTurn?.parts?.some((p) => p.inlineData?.data)) msAudio = Date.now() - t0 - (msSetup ?? 0);
      // O turno que só chamou a ferramenta também "completa": o que vale é o da resposta falada.
      if (!sc?.turnComplete || (msAudio === undefined && usadas.length)) return;
      // Um aviso no meio da conversa, como os da tarefa do Lume: ele tem que falar de novo.
      if (aviso && !antesDoAviso) { antesDoAviso = texto || " "; texto = ""; ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: aviso }] }], turnComplete: true } })); return; }
      fim({ ok: msAudio !== undefined, modelo: cfg.modelo, msSetup, msPrimeiroAudio: msAudio, ferramentas: usadas, transcricao: (antesDoAviso || texto).trim().slice(0, 200), ...(aviso ? { doAviso: texto.trim().slice(0, 200) } : {}) });
    };
    ws.onclose = (ev) => { if (ev.code !== 1000) { esquecerModeloLive(cfg.modelo); fim({ ok: false, modelo: cfg.modelo, msSetup, erro: `fechou ${ev.code} ${ev.reason}`.slice(0, 200) }); } };
  });
}
