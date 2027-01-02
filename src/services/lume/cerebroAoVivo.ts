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
interface Sessao { ws: WebSocket; sistema: string; /** Foto leve: a lista já diz o que há na tela, e a resposta sai em 0,77 s em vez de 1,14 s (02/01). */ leve: boolean; modelo: string; em: number }
let pronta: Promise<Sessao> | null = null, soltar: NodeJS.Timeout | undefined;
const GUARDA = 60_000;
const acabou = (e: { code: number; reason: string }): boolean => /quota|exceeded|1011/i.test(`${e.code} ${e.reason}`);

/** Quem insiste em falar em vez de chamar a função sai da vez do Lume por 5 minutos. Só dele: para conversar com a Ely, falar é o certo. */
const falou2 = new Map<string, number>(), tagarelas = new Map<string, number>();
/** Os da família 2 são lentos e respondem torto aos passos (02/01: três provas perdidas). */
const serve = (m: string): boolean => !/gemini-2/.test(m) && (tagarelas.get(m) ?? 0) < Date.now();
const soFala = (m: string): void => { const n = (falou2.get(m) ?? 0) + 1; falou2.set(m, n); if (n >= 2) { falou2.delete(m); tagarelas.set(m, Date.now() + 5 * 60_000); } };

async function abrir(sistema: string, leve: boolean, funcao: Funcao = RESPONDER): Promise<Sessao> {
  const m = await modeloDoAoVivo(serve); if (!m) throw new Error("sem modelo ao vivo");
  return new Promise((ok, nao) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(m.chave)}`);
    const prazo = setTimeout(() => { ws.close(); nao(new Error("o ao vivo demorou para conectar")); }, 6000);
    ws.onopen = () => ws.send(JSON.stringify({ setup: { model: `models/${m.modelo}`, generationConfig: { responseModalities: ["AUDIO"], temperature: 0, ...(leve ? { mediaResolution: "MEDIA_RESOLUTION_LOW" } : {}) },
      systemInstruction: { parts: [{ text: `${sistema}\nVocê não fala: responda chamando a função "responder" uma vez, e mais nada.` }] }, tools: [{ functionDeclarations: [funcao] }] } }));
    ws.onmessage = () => { clearTimeout(prazo); ok({ ws, sistema, leve, modelo: m.modelo, em: Date.now() }); };
    ws.onclose = (e) => { clearTimeout(prazo); const limite = acabou(e); if (e.code !== 1000) esquecerModeloLive(m.modelo, limite); nao(Object.assign(new Error(`o ao vivo (${m.modelo}) fechou: ${e.code} ${e.reason}`.slice(0, 200)), { limite })); };
    ws.onerror = () => {};
  });
}
function guardar(sistema: string, leve: boolean): void {
  const p = pronta = abrir(sistema, leve); p.catch(() => { if (pronta === p) pronta = null; });
  clearTimeout(soltar); soltar = setTimeout(() => { if (pronta === p) { pronta = null; void p.then((s) => s.ws.close(1000), () => {}); } }, GUARDA); soltar.unref?.();
}
/** A tarefa vai começar: a conversa já fica aberta. Não gasta nada se ninguém usar. */
export const aquecerAoVivo = (sistema: string): void => { if (!pronta) guardar(sistema, true); };
async function pegar(sistema: string, leve: boolean): Promise<Sessao> {
  const p = pronta; pronta = null;
  const s = p && await p.catch(() => null);
  if (s && s.sistema === sistema && s.leve === leve && s.ws.readyState === WebSocket.OPEN) return s;
  s?.ws.close(1000);
  return abrir(sistema, leve);
}

/** A lista de controles já conta a tela quase toda: a foto pode ir menor. Num jogo ou numa tela só de imagem, não. Pura. */
export const listaBasta = (texto: string): boolean => (texto.slice(Math.max(0, texto.indexOf("Controles da PÁGINA"))).match(/^\d+\|/gm)?.length ?? 0) >= 6;

/** A resposta no mesmo JSON dos outros cérebros. A cota é de cada modelo (02/01): acabou a de um, o próximo responde na hora. Falou em vez de chamar a função, pede de novo. */
export async function pensarAoVivo(sistema: string, texto: string, jpg: string, sinal: AbortSignal, esquema?: unknown): Promise<string> {
  for (let vez = 0; ; vez++) {
    try { return await umaVez(sistema, texto, jpg, sinal, esquema); }
    catch (e) { const { limite, falou, recusou } = e as { limite?: boolean; falou?: boolean; recusou?: boolean }; if (sinal.aborted || vez >= 3 || !limite && !falou && !recusou || !(await modeloDoAoVivo(serve))) throw e; console.log(`[lume] ${(e as Error).message.slice(0, 120)}; ${limite ? "vou para o próximo" : "peço de novo"}`); }
  }
}
/** Sem `esquema`, são os passos do Lume, e a próxima conversa já fica aberta. */
async function umaVez(sistema: string, texto: string, jpg: string, sinal: AbortSignal, esquema?: unknown): Promise<string> {
  const t0 = Date.now(), leve = !esquema && listaBasta(texto);
  const s = esquema ? await abrir(sistema, false, { name: "responder", description: "É a única forma de responder.", parameters: parametrosDoGemini(esquema as Esquema) }) : await pegar(sistema, leve); if (sinal.aborted) { s.ws.close(1000); throw new Error("parado"); }
  try {
    return await new Promise<string>((ok, nao) => {
      const parar = () => nao(new Error("parado")), prazo = setTimeout(() => nao(new Error("o ao vivo não respondeu a tempo")), 15_000);
      sinal.addEventListener("abort", parar, { once: true });
      let voz: NodeJS.Timeout | undefined;
      const fim = (f: () => void) => { clearTimeout(prazo); clearTimeout(voz); sinal.removeEventListener("abort", parar); f(); };
      s.ws.onclose = (e) => fim(() => { const limite = acabou(e), recusou = e.code === 1007 || e.code === 1008; if (limite || recusou) esquecerModeloLive(s.modelo, limite); nao(Object.assign(new Error(`o ao vivo (${s.modelo}) fechou: ${e.code} ${e.reason}`.slice(0, 200)), { limite, recusou })); });
      const mudo = () => fim(() => { soFala(s.modelo); nao(Object.assign(new Error("o ao vivo falou em vez de responder"), { falou: true })); });
      s.ws.onmessage = async (ev) => {
        let j: { toolCall?: { functionCalls?: { name: string; args?: unknown }[] }; serverContent?: { turnComplete?: boolean; modelTurn?: { parts?: { inlineData?: unknown }[] } } };
        try { j = JSON.parse(typeof ev.data === "string" ? ev.data : await (ev.data as Blob).text()); } catch { return; }
        const c = j.toolCall?.functionCalls?.find((x) => x.name === "responder");
        if (c) { falou2.delete(s.modelo); console.log(`[lume] ${s.modelo} em ${Date.now() - t0} ms${leve ? " (foto leve)" : ""}`); fim(() => ok(JSON.stringify(c.args ?? {}))); return; }
        // Começou a falar: não espera a frase inteira (até 8 s). Meio segundo, para o caso de a função vir logo atrás.
        if (j.serverContent?.modelTurn?.parts?.some((p) => p.inlineData)) voz ??= setTimeout(mudo, 500);
        if (j.serverContent?.turnComplete) mudo();
      };
      s.ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [...(jpg ? [{ inlineData: { mimeType: "image/jpeg", data: jpg } }] : []), { text: texto }] }], turnComplete: true } }));
    });
  } finally { s.ws.onclose = null; s.ws.close(1000); if (!sinal.aborted && !esquema) guardar(sistema, leve); }
}
