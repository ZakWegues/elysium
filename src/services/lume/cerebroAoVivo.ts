import { esquecerModeloLive, modeloDoAoVivo } from "../liveGemini";

/**
 * O Gemini ao vivo pensando pelo Lume (02/01): a mesma foto e a mesma lista vão por uma conversa aberta, e a
 * resposta vem como chamada de função, sem voz. A cota dele é separada da dos outros, e a próxima conversa já
 * fica aberta enquanto o cursor anda, então não há espera para conectar.
 */
const TEXTO = { type: "STRING" };
const RESPONDER = { name: "responder", description: "Diz os próximos passos. É a única forma de responder.", parameters: { type: "OBJECT", required: ["vejo", "passos"], properties: {
  vejo: TEXTO,
  passos: { type: "ARRAY", items: { type: "OBJECT", required: ["acao", "fala"], properties: {
    acao: { type: "STRING", enum: ["clicar", "clicar_duplo", "clicar_direito", "arrastar", "escrever", "tecla", "abrir", "rolar", "esperar", "perguntar", "concluir"] },
    id: { type: "INTEGER", description: "O número do controle na lista. Sem isto, descreva em alvo." }, alvo: TEXTO, para: TEXTO, texto: TEXTO, tecla: TEXTO, direcao: { type: "STRING", enum: ["cima", "baixo"] }, arriscado: { type: "BOOLEAN" }, fala: TEXTO } } },
} } };

interface Funcao { name: string; description: string; parameters: unknown }
type Esquema = { type?: string | string[]; enum?: unknown[]; description?: string; properties?: Record<string, Esquema>; items?: Esquema; required?: string[] };
/** O esquema JSON no formato de parâmetros do Gemini: um tipo só, e "ou nulo" vira campo que pode faltar. Pura. */
export function parametrosDoGemini(e: Esquema): Record<string, unknown> {
  const tipos = [e.type ?? "string"].flat(), nulo = tipos.includes("null");
  return { type: tipos.find((t) => t !== "null")!.toUpperCase(), ...(nulo ? { nullable: true } : {}), ...(e.description ? { description: e.description } : {}), ...(e.enum ? { enum: e.enum.filter((x) => x !== null).map(String) } : {}),
    ...(e.items ? { items: parametrosDoGemini(e.items) } : {}), ...(e.properties ? { properties: Object.fromEntries(Object.entries(e.properties).map(([k, v]) => [k, parametrosDoGemini(v)])), required: e.required ?? [] } : {}) };
}
interface Sessao { ws: WebSocket; sistema: string; modelo: string; em: number }
let pronta: Promise<Sessao> | null = null, soltar: NodeJS.Timeout | undefined;
const GUARDA = 60_000;

async function abrir(sistema: string, funcao: Funcao = RESPONDER): Promise<Sessao> {
  const m = await modeloDoAoVivo(); if (!m) throw new Error("sem modelo ao vivo");
  return new Promise((ok, nao) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(m.chave)}`);
    const prazo = setTimeout(() => { ws.close(); nao(new Error("o ao vivo demorou para conectar")); }, 6000);
    ws.onopen = () => ws.send(JSON.stringify({ setup: { model: `models/${m.modelo}`, generationConfig: { responseModalities: ["AUDIO"], temperature: 0 },
      systemInstruction: { parts: [{ text: `${sistema}\nVocê não fala: responda chamando a função "responder" uma vez, e mais nada.` }] }, tools: [{ functionDeclarations: [funcao] }] } }));
    ws.onmessage = () => { clearTimeout(prazo); ok({ ws, sistema, modelo: m.modelo, em: Date.now() }); };
    ws.onclose = (e) => { clearTimeout(prazo); if (e.code !== 1000) esquecerModeloLive(m.modelo); nao(Object.assign(new Error(`o ao vivo fechou: ${e.code} ${e.reason}`.slice(0, 200)), { limite: /quota|exceeded|1011/i.test(`${e.code} ${e.reason}`) })); };
    ws.onerror = () => {};
  });
}
function guardar(sistema: string): void {
  const p = pronta = abrir(sistema); p.catch(() => { if (pronta === p) pronta = null; });
  clearTimeout(soltar); soltar = setTimeout(() => { if (pronta === p) { pronta = null; void p.then((s) => s.ws.close(1000), () => {}); } }, GUARDA); soltar.unref?.();
}
/** A tarefa vai começar: a conversa já fica aberta. Não gasta nada se ninguém usar. */
export const aquecerAoVivo = (sistema: string): void => { if (!pronta) guardar(sistema); };
async function pegar(sistema: string): Promise<Sessao> {
  const p = pronta; pronta = null;
  const s = p && await p.catch(() => null);
  if (s && s.sistema === sistema && s.ws.readyState === WebSocket.OPEN) return s;
  s?.ws.close(1000);
  return abrir(sistema);
}

/** A resposta no mesmo JSON dos outros cérebros. Sem `esquema`, são os passos do Lume, e a próxima conversa já fica aberta. */
export async function pensarAoVivo(sistema: string, texto: string, jpg: string, sinal: AbortSignal, esquema?: unknown): Promise<string> {
  const s = esquema ? await abrir(sistema, { name: "responder", description: "É a única forma de responder.", parameters: parametrosDoGemini(esquema as Esquema) }) : await pegar(sistema); if (sinal.aborted) { s.ws.close(1000); throw new Error("parado"); }
  try {
    return await new Promise<string>((ok, nao) => {
      const parar = () => nao(new Error("parado")), prazo = setTimeout(() => nao(new Error("o ao vivo não respondeu a tempo")), 15_000);
      sinal.addEventListener("abort", parar, { once: true });
      const fim = (f: () => void) => { clearTimeout(prazo); sinal.removeEventListener("abort", parar); f(); };
      s.ws.onclose = (e) => fim(() => nao(Object.assign(new Error(`o ao vivo fechou: ${e.code} ${e.reason}`.slice(0, 200)), { limite: /quota|exceeded/i.test(e.reason) })));
      s.ws.onmessage = async (ev) => {
        let j: { toolCall?: { functionCalls?: { name: string; args?: unknown }[] }; serverContent?: { turnComplete?: boolean } };
        try { j = JSON.parse(typeof ev.data === "string" ? ev.data : await (ev.data as Blob).text()); } catch { return; }
        const c = j.toolCall?.functionCalls?.find((x) => x.name === "responder");
        if (c) fim(() => ok(JSON.stringify(c.args ?? {}))); else if (j.serverContent?.turnComplete) fim(() => nao(new Error("o ao vivo falou em vez de responder")));
      };
      s.ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [...(jpg ? [{ inlineData: { mimeType: "image/jpeg", data: jpg } }] : []), { text: texto }] }], turnComplete: true } }));
    });
  } finally { s.ws.onclose = null; s.ws.close(1000); if (!sinal.aborted && !esquema) guardar(sistema); }
}
