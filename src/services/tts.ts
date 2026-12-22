import { modoAtivo, modoDeConta } from "./modos";

function ehModoDeConta(): boolean {
  try { return modoDeConta(); } catch { return false; }
}
import { matematicaParaOuvido, paraOuvido } from "./falaParaOuvido";
import { MsEdgeTTS, OUTPUT_FORMAT, ProsodyOptions } from "msedge-tts";
import { getConfig, getGeminiKey } from "../main/config";
import { estiloDaFala, fluxoVozGemini, sintetizarVozGemini, vozGeminiValida } from "./vozGemini";
import type { Humor } from "./humor";
import { duracaoDoMp3, Palavra, palavrasDoMetadado, palavrasPeloTexto } from "./bolota";
import { falarArquivo, falarFluxo, falarNoStudio, pararStudio, prepararNoStudio, usaStudio, type Fluxo } from "./vozStudioStream";

// 13/10: a Thalita Multilingual é a geração mais nova das vozes pt-BR do Edge (a Francisca é a
// antiga) — o dono achou a voz "estranha" e pediu a melhor possível.
const VOICE = "pt-BR-ThalitaMultilingualNeural";
const TTS_TIMEOUT_MS = 30_000;

// Rate/pitch levemente reduzidos: soa menos apressado e menos robótico
// que o padrão (rate 1.0 / pitch +0Hz) do msedge-tts.
const PROSODY_MASCULINA: ProsodyOptions = { rate: "-8%", pitch: "-3%", volume: "+0%" };
// A Francisca/Thalita (02/10) com o pitch baixado soa abafada; só um pouco mais devagar basta.
const PROSODY_FEMININA: ProsodyOptions = { rate: "-4%", pitch: "+0%", volume: "+0%" };

/**
 * Das 22 h às 7 h a Ely fala mais baixo (02/10): resposta no volume do dia, de madrugada,
 * acorda a casa. Desliga em Ajustes → Voz (`vozBaixaDeNoite`).
 */
export function ehNoite(d = new Date(), ligado = getConfig().vozBaixaDeNoite !== false): boolean {
  if (!ligado) return false;
  const h = d.getHours();
  return h >= 22 || h < 7;
}

export function prosodiaDa(voz: string, noite = ehNoite()): ProsodyOptions {
  const base = /^pt-BR-(Antonio|Macerio)/.test(voz) ? PROSODY_MASCULINA : PROSODY_FEMININA;
  return noite ? { ...base, volume: "-30%" } : base;
}

/**
 * Vozes que mudaram de nome ou não existem no serviço gratuito do Edge (fase 19): a
 * "pt-BR-ThalitaNeural" hoje é "ThalitaMultilingualNeural", e a Macerio é só do Azure pago.
 * Com o nome errado a síntese falha (antes caía no SAPI robótico; desde 25/10 a Ely fica só
 * no texto). Pura.
 */
export function vozEfetiva(voz: string | undefined): string {
  const v = voz?.trim() || VOICE;
  if (v === "pt-BR-ThalitaNeural") return "pt-BR-ThalitaMultilingualNeural";
  if (/^pt-BR-Macerio/.test(v)) return "pt-BR-AntonioNeural";
  return v;
}

/**
 * A voz agora: a escolhida em Ajustes, ou a do modo ligado (fase 20 — o modo inglês fala com
 * a Thalita multilíngue, que pronuncia inglês de verdade; a Francisca lê "weekend" em português).
 */
export function vozDoMomento(): string {
  let doModo: string | undefined;
  try { doModo = modoAtivo()?.voz; } catch { /* sem modo */ }
  return doModo ?? vozEfetiva(getConfig().voice);
}

function pct(n: number): string {
  const r = Math.round(n);
  return `${r >= 0 ? "+" : ""}${r}%`;
}

/**
 * A prosódia do momento (fase 19, bloco 189). O Edge gratuito não aceita estilos de emoção
 * (`express-as`), só velocidade, tom e volume — então o "jeito" da fala vem daqui, em
 * passos pequenos (o que passa de ~8% soa artificial):
 *  - a velocidade que o dono escolheu em Ajustes (−10 a +10);
 *  - com pressa, mais rápida; cansado ou triste, mais lenta e um pouco mais grave;
 *  - à noite, um pouco mais lenta e 30% mais baixa (o volume já existia).
 * Pura, para teste.
 */
export function prosodiaDoMomento(voz: string, opcoes: { noite?: boolean; humor?: Humor; velocidade?: number } = {}): ProsodyOptions {
  // 13/10: o tom NUNCA é mexido — qualquer pitch fora do natural deixava a voz "estranha"
  // (soa sintetizada). Só velocidade, em passos pequenos, e o volume à noite.
  const masculina = /^pt-BR-(Antonio|Macerio)/.test(voz);
  const moderna = /Multilingual/.test(voz);
  let rate = masculina ? -6 : moderna ? 0 : -4;
  const vel = Number(opcoes.velocidade);
  rate += Number.isFinite(vel) ? Math.max(-10, Math.min(10, vel)) : 0;
  switch (opcoes.humor) {
    case "apressado": rate += 4; break;
    case "cansado":
    case "triste":    rate -= 3; break;
    default: break;
  }
  if (opcoes.noite) rate -= 2;
  return { rate: pct(rate), pitch: "+0%", volume: opcoes.noite ? "-30%" : "+0%" };
}

/** A prosódia de agora, com a config e o relógio. */
function prosodiaAgora(voz: string, humor?: Humor): ProsodyOptions {
  return prosodiaDoMomento(voz, { noite: ehNoite(), humor, velocidade: getConfig().velocidadeFala });
}

/** A prosódia inteira entra na chave: a mesma frase à tarde não pode tocar alta à noite, nem lenta com pressa. */
function chaveMp3(voz: string, limpo: string, p: ProsodyOptions): string {
  return `${voz}|${p.rate}|${p.pitch}|${p.volume}|${limpo}`;
}

let _cancelFn: (() => void) | null = null;

export function cancelSpeak(): void {
  if (_cancelFn) { _cancelFn(); _cancelFn = null; }
  // 12/11: o tocador do VoiceStudio também (e os beats).
  pararStudio();
}

/**
 * Strip URLs, file paths, code blocks, emojis, and markdown syntax
 * from text before TTS. Display side (chat) always receives the raw text.
 */
export function cleanTextForSpeech(raw: string, conta = ehModoDeConta()): string {
  // Fase 20: no modo matemática a conta vira fala ANTES da limpeza do markdown, que comia o
  // "*" da multiplicação e lia "3/4" como data.
  if (conta) raw = matematicaParaOuvido(raw);
  // Fase 18: depois de limpar o markdown, números, datas e unidades viram fala (falaParaOuvido.ts).
  return paraOuvido(raw
    .replace(/```[\s\S]*?```/g, "trecho de código")
    .replace(/`[^`\n]+`/g, "código")
    .replace(/https?:\/\/[^\s)>\]"']+/gi, "o link")
    .replace(/[A-Za-z]:\\[^\s,;'"<>|]+/g, "o caminho")
    .replace(/#{1,6}\s?/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_\n]+)_/g, "$1")
    .replace(/[\u{1F000}-\u{1FFFF}]|[\u{2600}-\u{27BF}]|[\u{2300}-\u{23FF}]|[\u{1F300}-\u{1F9FF}]|[\u{FE00}-\u{FEFF}]/gu, "")
    .replace(/[!?.]{3,}/g, ".")
    .replace(/[-=_*~]{3,}/g, "")
    .replace(/^[-*+>]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    // "Ely" (o nome da assistente, 02/10) é lido "Éli" — a voz pt-BR lia "Élai", como em inglês.
    .replace(/\bEly\b/gi, "Éli")
    .replace(/\s+/g, " ")
    .trim())
    // Teto DEPOIS de expandir ("16h" vira "16 horas"): folga para a parte de 1400 do celular.
    .substring(0, 2600);
}

// ── Voz para o celular (bloco 85) ────────────────────────────────────────────
// O celular falava com o `expo-speech` (a voz do Android, bem pior que a neural daqui).
// Agora ele pede o MP3 ao PC. Instância própria do MsEdgeTTS: a do `synthesize` pode estar
// no meio de uma fala na caixa de som, e `setMetadata` na mesma instância trocaria a voz
// dela no meio. Cache das últimas 20 falas: tocar de novo a mesma resposta não sintetiza.
let _ttsCelular: MsEdgeTTS | null = null;
const cacheMp3 = new Map<string, Buffer>();
/** Fase 21: o tempo de cada palavra do MP3 de mesma chave — o pulso da bolota. */
const cachePalavras = new Map<string, Palavra[]>();

/**
 * Fase 21 (bloco 214): avisa quando o áudio da Ely COMEÇA a tocar, com a duração e o tempo de
 * cada palavra.
 */
export interface AudioTocando { texto: string; durMs: number; palavras: Palavra[] }
let ouvinteAudio: (a: AudioTocando) => void = () => {};
export function aoTocarAudio(fn: (a: AudioTocando) => void): void { ouvinteAudio = fn; }
function avisarAudio(a: AudioTocando): void {
  try { ouvinteAudio(a); } catch { /* bolota fechada não trava a fala */ }
}

/** Junta o metadado de palavras de um `toStream` (o stream pode não existir). */
function coletarPalavras(metadataStream: NodeJS.ReadableStream | null): () => Palavra[] {
  const pedacos: string[] = [];
  metadataStream?.on("data", (c: Buffer) => pedacos.push(String(c)));
  return () => palavrasDoMetadado(pedacos);
}

function guardarPalavras(chave: string, palavras: Palavra[]): void {
  if (!palavras.length) return;
  cachePalavras.set(chave, palavras);
  if (cachePalavras.size > 20) cachePalavras.delete(cachePalavras.keys().next().value as string);
}

/**
 * 26/10: a Thalita do serviço gratuito passou a falhar ~5 em 6 vezes ("Stream closed before the
 * synthesis completed") enquanto a Francisca e o Antonio seguiam firmes. A voz que falhar fica de
 * lado por 15 min e a fala sai na Francisca — neural do mesmo jeito, nunca a robótica.
 */
const VOZ_RESERVA = "pt-BR-FranciscaNeural";
const vozRuimAte = new Map<string, number>();
function vozUtilizavel(voz: string): string {
  return voz !== VOZ_RESERVA && (vozRuimAte.get(voz) ?? 0) > Date.now() ? VOZ_RESERVA : voz;
}
function marcarVozRuim(voz: string): string {
  if (voz !== VOZ_RESERVA && !((vozRuimAte.get(voz) ?? 0) > Date.now())) {
    vozRuimAte.set(voz, Date.now() + 15 * 60_000);
    console.warn(`[TTS] ${voz} falhou; a ${VOZ_RESERVA} fala por 15 min`);
  }
  return voz;
}

/**
 * 26/10: a voz do Gemini (vozGemini.ts) vem primeiro quando há chave e o dono não escolheu o Edge
 * em Ajustes → Voz. Falhou ou cota acabou → o Edge neural de sempre. Nunca a robótica.
 */
function usarVozGemini(): boolean {
  return getConfig().vozProvedor !== "edge" && !!getGeminiKey() && Date.now() >= geminiLentoAte;
}

/**
 * 21/12: a fala não espera mais que isto pelo primeiro som do Gemini. Passou (ou falhou), o RESTO da
 * resposta vai na voz do Edge também: trocar de voz a cada frase soa pior que qualquer uma delas.
 * A pausa dobra a cada vez (2, 4… até 30 min) e zera quando o Gemini volta a responder a tempo.
 */
const ESPERA_DO_GEMINI_MS = 2500;
let geminiLentoAte = 0;
let geminiLento = 0;
/** 2, 4, 8… até 30 min. Pura. */
export function pausaDoGeminiLento(vezes: number): number { return Math.min(30, 2 ** Math.max(1, vezes)) * 60_000; }
function marcarGeminiLento(motivo: string): void {
  geminiLentoAte = Date.now() + pausaDoGeminiLento(++geminiLento);
  console.warn(`[TTS] voz do Gemini ${motivo}; a do Edge fala por ${Math.round((geminiLentoAte - Date.now()) / 60_000)} min`);
}

/** As falas do Gemini em andamento ou prontas: a que o `preSintetizar` começou é a MESMA que toca. */
const fluxos = new Map<string, { f: Fluxo; parar: AbortController }>();
function fluxoDaFala(limpo: string, humor?: Humor): { f: Fluxo; parar: AbortController } {
  const cfg = getConfig();
  const voz = vozGeminiValida(cfg.vozGemini), estilo = estiloDaFala({ noite: ehNoite(), humor, velocidade: cfg.velocidadeFala });
  const chave = `${voz}|${estilo}|${limpo}`;
  const ja = fluxos.get(chave);
  if (ja && !ja.f.falhou) return ja;
  const parar = new AbortController();
  const novo = { f: fluxoVozGemini(limpo, voz, estilo, { sinal: parar.signal }), parar };
  fluxos.set(chave, novo);
  if (fluxos.size > 12) fluxos.delete(fluxos.keys().next().value as string);
  return novo;
}

/** O primeiro som chega a tempo? Pura com o fluxo. */
export function comecouATempo(f: Fluxo, prazoMs: number): Promise<boolean> {
  return new Promise((ok) => {
    const fim = (v: boolean) => { clearTimeout(t); f.ouvintes.delete(ver); ok(v); };
    const ver = () => { if (f.pedacos.length) fim(true); else if (f.falhou) fim(false); };
    const t = setTimeout(() => fim(false), prazoMs);
    f.ouvintes.add(ver);
    ver();
  });
}

async function falaGemini(limpo: string, humor?: Humor): Promise<Buffer | null> {
  const cfg = getConfig();
  const voz = vozGeminiValida(cfg.vozGemini);
  const estilo = estiloDaFala({ noite: ehNoite(), humor, velocidade: cfg.velocidadeFala });
  const chave = `gemini|${voz}|${estilo}|${limpo}`;
  const guardado = cacheMp3.get(chave);
  if (guardado) return guardado;
  const t0 = Date.now();
  const r = await sintetizarVozGemini(limpo, voz, estilo, { prazoMs: 7000 }).catch(() => null);
  if (!r) { marcarGeminiLento("não respondeu"); return null; }
  console.log(`[TTS] Gemini ${r.modelo} (${voz}) em ${Date.now() - t0} ms`);
  cacheMp3.set(chave, r.wav);
  if (cacheMp3.size > 20) cacheMp3.delete(cacheMp3.keys().next().value as string);
  return r.wav;
}

/** O áudio de uma fala para o celular: WAV do Gemini ou MP3 do Edge. */
export async function sintetizarAudio(texto: string, humor?: Humor): Promise<{ audio: Buffer; tipo: "audio/wav" | "audio/mpeg" }> {
  if (usarVozGemini()) {
    const limpo = cleanTextForSpeech(texto);
    if (!limpo) throw new Error("nada para falar");
    const wav = await falaGemini(limpo, humor);
    if (wav) return { audio: wav, tipo: "audio/wav" };
  }
  return { audio: await sintetizarMp3(texto, humor), tipo: "audio/mpeg" };
}

export async function sintetizarMp3(texto: string, humor?: Humor): Promise<Buffer> {
  try { return await sintetizarMp3Com(texto, vozUtilizavel(vozDoMomento()), humor); }
  catch (e) {
    const voz = vozUtilizavel(vozDoMomento());
    if (voz === VOZ_RESERVA) throw e;
    marcarVozRuim(voz);
    return sintetizarMp3Com(texto, VOZ_RESERVA, humor);
  }
}

async function sintetizarMp3Com(texto: string, voz: string, humor?: Humor): Promise<Buffer> {
  const limpo = cleanTextForSpeech(texto);
  if (!limpo) throw new Error("nada para falar");
  const prosodia = prosodiaAgora(voz, humor);
  const chave = chaveMp3(voz, limpo, prosodia);
  const guardado = cacheMp3.get(chave);
  if (guardado) return guardado;

  if (!_ttsCelular) _ttsCelular = new MsEdgeTTS();
  await _ttsCelular.setMetadata(voz, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
  const { audioStream, metadataStream } = _ttsCelular.toStream(limpo, prosodia);
  const palavras = coletarPalavras(metadataStream);
  const pedacos: Buffer[] = [];
  await new Promise<void>((ok, falha) => {
    const t = setTimeout(() => falha(new Error("síntese demorou demais")), TTS_TIMEOUT_MS);
    audioStream.on("data", (c: Buffer) => pedacos.push(c));
    audioStream.on("end", () => { clearTimeout(t); ok(); });
    audioStream.on("error", (e) => { clearTimeout(t); falha(e); });
  }).catch((e) => { _ttsCelular = null; throw e; });
  const mp3 = Buffer.concat(pedacos);
  if (!mp3.length) throw new Error("síntese vazia");
  cacheMp3.set(chave, mp3);
  guardarPalavras(chave, palavras());
  if (cacheMp3.size > 20) cacheMp3.delete(cacheMp3.keys().next().value as string);
  return mp3;
}

/**
 * Divide uma fala longa em pedaços por frase (02/10), para a primeira começar a tocar
 * enquanto a seguinte sintetiza — como o modo voz do ChatGPT. Frases curtas se juntam
 * (cada pedaço é uma síntese e um player; "Ok." sozinho sairia picotado). Fala curta
 * volta inteira. Pura, para teste.
 */
// 13/10: pedaços maiores (110): cada pedaço é uma síntese separada, e a entonação recomeça em
// cada um — pedaço curto demais deixava a fala picotada.
export function dividirEmFrases(texto: string, minimo = 110): string[] {
  const t = texto.trim();
  if (t.length <= minimo * 2) return t ? [t] : [];
  const frases = t.split(/(?<=[.!?…])\s+/);
  const pedacos: string[] = [];
  let atual = "";
  for (const f of frases) {
    atual = atual ? `${atual} ${f}` : f;
    if (atual.length >= minimo) { pedacos.push(atual); atual = ""; }
  }
  if (atual) {
    if (pedacos.length && atual.length < minimo / 2) pedacos[pedacos.length - 1] += " " + atual;
    else pedacos.push(atual);
  }
  return pedacos;
}

/**
 * Sintetiza a próxima frase enquanto a atual toca (02/10). Vai para o mesmo cache do MP3
 * do celular, que o `synthesize` consulta antes de abrir a conexão de novo.
 */
export function preSintetizar(texto: string, humor?: Humor): void {
  // 12/11: com o VoiceStudio, a frase seguinte já vai sendo gerada no estúdio.
  if (usaStudio()) { prepararNoStudio(cleanTextForSpeech(texto)); return; }
  // 21/12: na MESMA voz que vai falar (antes preparava sempre a do Edge, e o preparo ia para o lixo).
  const limpo = cleanTextForSpeech(texto);
  if (limpo && usarVozGemini()) { fluxoDaFala(limpo, humor); return; }
  sintetizarMp3(texto, humor).catch(() => { /* o synthesize tenta de novo na hora */ });
}

/** O MP3 do Edge com até 3 tentativas (a voz de reserva entra sozinha). `null` = fica só o texto. */
async function mp3ComTentativas(texto: string, humor: Humor | undefined, cancelado: () => boolean): Promise<Buffer | null> {
  // 25/10: o dono não quer a voz do SAPI ("travada e sem sentimento"): esgotou, a Ely fica calada.
  for (let n = 1; n <= 3 && !cancelado(); n++) {
    try { return await sintetizarMp3(texto, humor); }
    catch (e) {
      console.error(`[TTS] síntese neural falhou (${n}/3):`, e instanceof Error ? e.message : e);
      if (n < 3) await new Promise((r) => setTimeout(r, n * 900));
    }
  }
  return null;
}

/**
 * Fala no PC. 21/12: um tocador só, sempre aberto (a janela do gravador, Web Audio), no lugar de um
 * PowerShell por frase: some a espera entre as frases e o arquivo temporário.
 */
export async function synthesize(text: string, humor?: Humor): Promise<void> {
  const clean = text?.trim() ? cleanTextForSpeech(text) : "";
  if (!clean) return;
  let parado = false;
  let soltar = () => {};
  const interrompida = new Promise<void>((r) => { soltar = r; });
  const parar = () => { if (parado) return; parado = true; pararStudio(); soltar(); };
  _cancelFn = parar;
  let relogio = setTimeout(parar, TTS_TIMEOUT_MS);
  /** Começou a sair: o prazo passa a ser o tamanho da fala. */
  const comecou = (durMs: number, palavras: Palavra[] = []) => {
    if (parado) return;
    clearTimeout(relogio);
    relogio = setTimeout(parar, durMs * 2 + 15_000);
    avisarAudio({ texto: clean, durMs, palavras: palavras.length ? palavras : palavrasPeloTexto(clean, durMs) });
  };
  try {
    await Promise.race([falarAgora(text, clean, humor, () => parado, comecou), interrompida]);
  } catch (err) {
    console.error("[TTS] falha ao tocar a fala neural:", err);
  } finally {
    clearTimeout(relogio);
    if (_cancelFn === parar) _cancelFn = null;
  }
}

async function falarAgora(texto: string, clean: string, humor: Humor | undefined, cancelado: () => boolean, comecou: (durMs: number, palavras?: Palavra[]) => void): Promise<void> {
  const t0 = Date.now();
  // 12/11: o VoiceStudio primeiro. Falhou antes de sair som → Gemini/Edge, nesta mesma fala.
  if (usaStudio() && await falarNoStudio(clean, ehNoite() ? 0.7 : 1, comecou, cancelado)) return;
  if (cancelado()) return;
  if (usarVozGemini()) {
    const { f, parar } = fluxoDaFala(clean, humor);
    // Se ele demorar, a do Edge já vem vindo: a troca não custa outra espera.
    const reserva = setTimeout(() => { if (!f.pedacos.length && !cancelado()) sintetizarMp3(texto, humor).catch(() => {}); }, 1300);
    const aTempo = await comecouATempo(f, ESPERA_DO_GEMINI_MS);
    clearTimeout(reserva);
    if (cancelado()) { if (!f.pronto) parar.abort(); return; }
    if (aTempo) {
      geminiLento = 0;
      console.log(`[TTS] Gemini: primeiro som em ${Date.now() - t0} ms`);
      await falarFluxo(f, clean, ehNoite() ? 0.8 : 1, comecou, cancelado);
      return;
    }
    if (!f.falhou) parar.abort();
    marcarGeminiLento(f.falhou ? "não respondeu" : "demorou para começar");
  }
  const mp3 = await mp3ComTentativas(texto, humor, cancelado);
  if (!mp3 || cancelado()) { if (!mp3) console.error("[TTS] síntese neural indisponível — fala só em texto desta vez"); return; }
  const voz = vozUtilizavel(vozDoMomento());
  console.log(`[TTS] Edge: primeiro som em ${Date.now() - t0} ms`);
  comecou(duracaoDoMp3(mp3.length), cachePalavras.get(chaveMp3(voz, clean, prosodiaAgora(voz, humor))));
  await falarArquivo(mp3, 1);
}
