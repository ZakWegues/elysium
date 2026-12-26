import { getApiKey, getConfig, getGeminiKey } from "../main/config";
import { cotaEsgotada, registrarUsoGemini } from "./cotaGemini";
import { falhaHttp, modeloBloqueado, registrarFalha, registrarSucesso } from "./cotaProvedores";
import { apiKeyError, audioError, ElysiumError, networkError } from "./errors";
import { transcreverPcm } from "./parakeet";
import { nomesParaOuvir } from "./gostos";

const GROQ_STT_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

/** O áudio do celular em PCM de 16 kHz, para o Parakeet. O main registra (a janela do gravador decodifica). */
let decodificar: (audio: Uint8Array) => Promise<Float32Array | null> = async () => null;
export function registrarDecodificador(fn: typeof decodificar): void { decodificar = fn; }

/** Os dois Whisper da Groq têm cota separada: acabou um, vai o outro. */
const WHISPERS = ["whisper-large-v3-turbo", "whisper-large-v3"];

/**
 * Transcrição de voz: recebe o áudio gravado (webm do PC, m4a do celular) e devolve o texto PT-BR.
 * 21/12: antes era só a Groq, e o áudio do celular se perdia com ela fora. Agora: Whisper da Groq →
 * o de transcrição do Gemini → o Parakeet deste PC.
 */
export async function transcribe(audio: Uint8Array, nomes?: string[]): Promise<string> {
  if (!audio || audio.byteLength < 1024) {
    console.error(`[STT] áudio vazio/curto demais (${audio?.byteLength ?? 0} bytes) — tratando como silêncio`);
    // áudio vazio/curto demais — trata como fala não captada
    return "";
  }

  const { mime, ext, label } = detectAudioType(audio);
  console.log(`[STT] transcrevendo ${audio.byteLength} bytes (${label})`);
  let falha: unknown = apiKeyError();
  if (getApiKey()) {
    const escolhido = getConfig().sttModel;
    for (const modelo of [escolhido, ...WHISPERS.filter((m) => m !== escolhido)]) {
      if (modeloBloqueado("groq", modelo)) { falha = networkError(`${modelo} sem cota`); continue; }
      try { return await pelaGroq(audio, modelo, mime, ext, nomes); }
      catch (e) { falha = e; if (e instanceof ElysiumError && e.kind === "api_key") break; }
    }
  }
  const g = await peloGemini(audio, mime, undefined, nomes, (e) => { if (!getApiKey()) falha = e; });
  if (g !== null) return acertarNomes(g);
  try {
    const pcm = await decodificar(audio);
    const texto = pcm ? await transcreverPcm(pcm) : "";
    if (texto) { console.log("[STT] transcrito no PC (Parakeet)"); return acertarNomes(texto); }
  } catch (e) { console.warn("[STT] Parakeet:", e instanceof Error ? e.message : e); }
  throw falha;
}

/** O corpo do pedido ao modelo de transcrição do Gemini. Pura. */
export function corpoDoGemini(audio: Uint8Array, mime: string, nomes: string[], limpo = false): object {
  return {
    model: MODELO_GEMINI,
    input: [{ type: "audio", data: Buffer.from(audio).toString("base64"), mime_type: mime }],
    generation_config: { transcription_config: { language_codes: ["pt-BR"], ...(nomes.length ? { custom_vocabulary: nomes } : {}), ...(limpo ? { mode: "smart" } : {}) } },
  };
}
const MODELO_GEMINI = "gemini-transcribe-1";

/** O texto da resposta das interações. `null` = formato inesperado. Pura. */
export function textoDaInteracao(j: unknown): string | null {
  const o = j as { output_text?: string; steps?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  if (typeof o.output_text === "string") return o.output_text.trim();
  const saida = (o.steps ?? []).filter((s) => s.type === "model_output");
  return saida.length ? saida.flatMap((s) => s.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join(" ").trim() : null;
}

/** `null` = não deu (sem chave, sem cota, recusou); "" = não havia fala. */
async function peloGemini(audio: Uint8Array, mime: string, limpo?: { nomes: string[]; prazoMs: number }, vocabulario = limpo?.nomes ?? nomesParaOuvir(), aoFalhar?: (e: ElysiumError) => void): Promise<string | null> {
  const chave = getGeminiKey();
  if (!chave || cotaEsgotada(MODELO_GEMINI) || audio.byteLength > 12 * 1024 * 1024) return null;
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST", headers: { "x-goog-api-key": chave, "Content-Type": "application/json" }, signal: AbortSignal.timeout(limpo?.prazoMs ?? 20_000),
      body: JSON.stringify(corpoDoGemini(audio, mime, vocabulario, !!limpo)),
    });
    const corpo = await r.text();
    registrarUsoGemini("escuta", MODELO_GEMINI, r.status, r.ok ? "" : corpo);
    if (!r.ok) aoFalhar?.(r.status === 400 ? audioError(corpo.slice(0, 200)) : networkError(`HTTP ${r.status} ${corpo.slice(0, 200)}`));
    if (!r.ok) { console.warn(`[STT] Gemini respondeu ${r.status}: ${corpo.replace(/\s+/g, " ").slice(0, 160)}`); return null; }
    const texto = textoDaInteracao(JSON.parse(corpo));
    if (texto !== null) console.log("[STT] transcrito pelo Gemini");
    return texto;
  } catch (e) { aoFalhar?.(networkError(String(e))); console.warn("[STT] Gemini:", e instanceof Error ? e.message : e); return null; }
}

/** 21/12 — ditado: sem os vícios da fala e com as correções faladas já aplicadas. `null` = não deu. */
export function transcreverLimpo(audio: Uint8Array, nomes: string[]): Promise<string | null> {
  return peloGemini(audio, detectAudioType(audio).mime, { nomes, prazoMs: 5_000 + Math.min(10_000, Math.round(audio.byteLength / 50)) });
}

async function pelaGroq(audio: Uint8Array, modelo: string, mime: string, ext: string, vocabulario?: string[]): Promise<string> {
  const form = new FormData();
  const blob = new Blob([Buffer.from(audio)], { type: mime });
  form.append("file", blob, `audio.${ext}`);
  form.append("model", modelo);
  form.append("language", "pt");
  // 25/11: com detalhes, para saber quando não havia fala nenhuma.
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  // 23/11: os artistas dele ajudam o nome em inglês a sair certo. Áudio curto fica sem: no silêncio
  // o Whisper repetiria a lista.
  const nomes = audio.byteLength > 24_000 ? vocabulario ?? nomesParaOuvir() : [];
  if (nomes.length) form.append("prompt", `Pedido em português para a Ely. Pode citar: ${nomes.join(", ")}.`.slice(0, 600));

  let res: Response;
  try {
    res = await fetch(GROQ_STT_URL, {
      // 31/10: o pedido de voz não pode ficar pendurado sem prazo.
      // 21/12: curto, para a reserva entrar logo; áudio grande ganha mais tempo de envio.
      signal: AbortSignal.timeout(12_000 + Math.min(30_000, Math.round(audio.byteLength / 50))),
      method: "POST",
      headers: { Authorization: `Bearer ${getApiKey()}` },
      body: form,
    });
  } catch (e) {
    console.error("[STT] falha de rede ao chamar a Groq:", e);
    registrarFalha("groq", modelo, (e as Error)?.name === "TimeoutError" ? { tempo: true } : { rede: true });
    throw networkError(String(e));
  }

  if (res.status === 401) throw apiKeyError();
  if (!res.ok) {
    const text = await safeText(res);
    console.error(`[STT] Groq retornou ${res.status}: ${text}`);
    registrarFalha("groq", modelo, falhaHttp(res, text));
    throw res.status === 400 || res.status === 422 ? audioError(text) : networkError(`STT HTTP ${res.status} ${text}`);
  }

  let data: { text?: string; segments?: { text?: string; no_speech_prob?: number; avg_logprob?: number }[] };
  try {
    data = (await res.json()) as typeof data;
  } catch (e) {
    console.error("[STT] resposta da Groq não é JSON válido:", e);
    throw networkError(`resposta inválida da Groq: ${String(e)}`);
  }
  registrarSucesso("groq", modelo);
  if (semFala(data)) {
    console.log("[STT] áudio sem fala; descartado");
    return "";
  }
  return acertarNomes((data.text || "").trim());
}

/** 22/12: "Claude Opus 5.6" chegava como "Cloud Opus", e ela foi procurar no Google Cloud. Pura. */
export function acertarNomes(texto: string): string {
  return texto.replace(/\b(?:cloude?|claud|clode|klaude?|clau)(?=[\s-]+(?:opus|sonnet|sonet|haiku|fable|code|da anthropic)\b)/gi, "Claude");
}

/** O que o Whisper inventa no silêncio. */
const DE_SILENCIO = /^(?:obrigad[oa]|muito obrigad[oa]|tchau(?: tchau)?|legendas? (?:pela|por).*|inscreva-se.*|e a[íi]|[.…\s]*|amara\.org.*)[.!…]?$/i;

/** Áudio sem fala: todos os trechos dizem isso, ou é uma frase típica de silêncio com dúvida. Pura. */
export function semFala(d: { text?: string; segments?: { no_speech_prob?: number; avg_logprob?: number }[] }): boolean {
  const s = d.segments ?? [];
  if (!s.length) return false;
  const duvida = (x: { no_speech_prob?: number }) => x.no_speech_prob ?? 0;
  if (s.every((x) => duvida(x) > 0.7 && (x.avg_logprob ?? 0) < -0.5)) return true;
  return DE_SILENCIO.test((d.text ?? "").trim()) && s.every((x) => duvida(x) > 0.25 || (x.avg_logprob ?? 0) < -0.7);
}

/** Identifica o container real pelos magic bytes (independe do que o cliente alega mandar) e escolhe mime/extensão corretos pra Groq. */
function detectAudioType(audio: Uint8Array): { mime: string; ext: string; label: string } {
  const b = audio;
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) {
    return { mime: "audio/webm", ext: "webm", label: "webm/mkv (EBML)" };
  }
  if (b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    return { mime: "audio/mp4", ext: "m4a", label: `mp4/m4a (ftyp, brand="${brand}")` };
  }
  if (b.length >= 4 && b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) {
    return { mime: "audio/ogg", ext: "ogg", label: "ogg" };
  }
  if (b.length >= 3 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) {
    return { mime: "audio/mpeg", ext: "mp3", label: "mp3 (ID3)" };
  }
  if (b.length >= 4 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) {
    return { mime: "audio/wav", ext: "wav", label: "wav/riff" };
  }
  const hex = Array.from(b.slice(0, 4)).map(x => x.toString(16).padStart(2, "0")).join(" ");
  // desconhecido — assume webm (comportamento original, cobre o gravador desktop)
  return { mime: "audio/webm", ext: "webm", label: `desconhecido (primeiros bytes: ${hex}), assumindo webm` };
}

async function safeText(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 300);
  } catch {
    return "";
  }
}
