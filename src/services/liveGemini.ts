import { getConfig, getGeminiKey } from "../main/config";
import { buildMemoryBlock } from "./memoryStore";
import { vozGeminiValida } from "./vozGemini";

/**
 * Voz ao vivo com o Gemini Live no PC (10/12): fala por cima, resposta na hora. A sessão roda no
 * dashboard (microfone com cancelamento de eco do Chromium + WebSocket do Gemini + alto-falante);
 * aqui só o que ela precisa para começar. Sem chave ou sem modelo ao vivo, o live antigo vale.
 * Sem ver a tela (o dono pediu) e sem ferramentas do PC nesta primeira versão: conversa e pesquisa.
 */

/** O modelo Live mais novo (os que falam `bidiGenerateContent`), preferindo o de áudio nativo. Pura. */
export function escolherModeloLive(modelos: { name: string; supportedGenerationMethods?: string[] }[]): string | null {
  const vivos = modelos.filter((m) => m.supportedGenerationMethods?.includes("bidiGenerateContent")).map((m) => m.name.replace(/^models\//, ""));
  const versao = (n: string) => parseFloat(/gemini-(\d+(?:\.\d+)?)/.exec(n)?.[1] ?? "0");
  const nota = (n: string) => versao(n) * 10 + (/native-audio/.test(n) ? 2 : 0) + (/preview|exp/.test(n) ? 0 : 1);
  return vivos.sort((a, b) => nota(b) - nota(a))[0] ?? null;
}

let modeloCache: { chave: string; modelo: string } | null = null;

export async function configDoAoVivo(): Promise<{ chave: string; modelo: string; sistema: string; voz: string } | null> {
  const chave = getGeminiKey();
  if (!chave) return null;
  if (!modeloCache || modeloCache.chave !== chave) {
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": chave }, signal: AbortSignal.timeout(10_000) });
      const modelo = escolherModeloLive(((await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] }).models ?? []);
      if (!modelo) return null;
      modeloCache = { chave, modelo };
    } catch { return null; }
  }
  const sistema = [
    "Você é a Ely, assistente pessoal do dono, em português do Brasil. Conversa por voz ao vivo: frases curtas e naturais, calorosas, sem listas nem markdown.",
    "Se ele pedir algo atual, pesquise. Você não mexe no PC nesta conversa: para abrir programas ou tocar música, diga que ele pode sair do ao vivo e pedir no chat.",
    buildMemoryBlock(""),
  ].filter(Boolean).join("\n");
  return { chave, modelo: modeloCache.modelo, sistema, voz: vozGeminiValida(getConfig().vozGemini) };
}

/** O modelo deu 404 (saiu da API): escolhe de novo na próxima. */
export function esquecerModeloLive(): void { modeloCache = null; }

/**
 * Teste de ponta a ponta sem microfone (bancada, `node scripts/medirProvedores.mjs --aovivo`):
 * abre a sessão, manda "oi" em texto e mede quanto tempo até o primeiro pedaço de áudio.
 */
export async function testarAoVivo(): Promise<{ ok: boolean; modelo?: string; msSetup?: number; msPrimeiroAudio?: number; transcricao?: string; erro?: string }> {
  const cfg = await configDoAoVivo();
  if (!cfg) return { ok: false, erro: "sem chave do Gemini ou sem modelo ao vivo" };
  const t0 = Date.now();
  return await new Promise((ok) => {
    let msSetup: number | undefined, msAudio: number | undefined, texto = "";
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(cfg.chave)}`);
    const fim = (r: Awaited<ReturnType<typeof testarAoVivo>>) => { clearTimeout(prazo); try { ws.close(1000); } catch { /* */ } ok(r); };
    const prazo = setTimeout(() => fim({ ok: false, modelo: cfg.modelo, msSetup, erro: "sem resposta em 20 s" }), 20_000);
    ws.onopen = () => ws.send(JSON.stringify({ setup: {
      model: `models/${cfg.modelo}`,
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voz } } } },
      systemInstruction: { parts: [{ text: cfg.sistema }] },
      outputAudioTranscription: {},
    } }));
    ws.onmessage = async (ev) => {
      let j: { setupComplete?: unknown; serverContent?: { modelTurn?: { parts?: { inlineData?: { data?: string } }[] }; outputTranscription?: { text?: string }; turnComplete?: boolean } };
      try { j = JSON.parse(typeof ev.data === "string" ? ev.data : await (ev.data as Blob).text()); } catch { return; }
      if (j.setupComplete) {
        msSetup = Date.now() - t0;
        ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: "Oi, Ely! Responde só: tudo certo." }] }], turnComplete: true } }));
        return;
      }
      const sc = j.serverContent;
      if (sc?.outputTranscription?.text) texto += sc.outputTranscription.text;
      if (msAudio === undefined && sc?.modelTurn?.parts?.some((p) => p.inlineData?.data)) msAudio = Date.now() - t0 - (msSetup ?? 0);
      if (sc?.turnComplete) fim({ ok: msAudio !== undefined, modelo: cfg.modelo, msSetup, msPrimeiroAudio: msAudio, transcricao: texto.trim().slice(0, 120) });
    };
    ws.onclose = (ev) => { if (ev.code !== 1000) { if (/not found|404/i.test(ev.reason)) esquecerModeloLive(); fim({ ok: false, modelo: cfg.modelo, msSetup, erro: `fechou ${ev.code} ${ev.reason}`.slice(0, 200) }); } };
  });
}
