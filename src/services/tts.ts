import { modoAtivo, modoDeConta } from "./modos";

function ehModoDeConta(): boolean {
  try { return modoDeConta(); } catch { return false; }
}
import { matematicaParaOuvido, paraOuvido } from "./falaParaOuvido";
import { MsEdgeTTS, OUTPUT_FORMAT, ProsodyOptions } from "msedge-tts";
import { getConfig, getGeminiKey } from "../main/config";
import { estiloDaFala, fluxoVozGemini, restoDaFala, sintetizarVozGemini, temVozGemini, vozGeminiValida } from "./vozGemini";
import type { Humor } from "./humor";
import { duracaoDoMp3, Palavra, palavrasDoMetadado, palavrasPeloTexto } from "./bolota";
import { falarArquivo, falarFluxo, falharStudio, msDoFluxo, pararStudio, pedirAoStudio, usaStudio, type Fluxo } from "./vozStudioStream";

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
  cortes++;
  if (_cancelFn) { _cancelFn(); _cancelFn = null; }
  // 25/12: o que vinha para as próximas frases também para, senão a fala nova dividia a cota com a velha.
  soltarGemini();
  preparada = null;
  daVez = null;
  // 12/11: o tocador do VoiceStudio também (e os beats).
  pararStudio();
}

/**
 * 25/12: uma resposta, uma voz. As frases de uma resposta vêm emendadas; a voz que falou a última
 * segura as próximas, e só uma falha troca, sempre para baixo nesta ordem. Sem isto, o descanso de
 * uma voz acabava no meio da resposta e ela voltava na frase seguinte.
 */
const ORDEM = ["studio", "gemini", "edge"] as const;
type Voz = (typeof ORDEM)[number];
const EMENDA_MS = 8000;
let daVez: { voz: Voz; escolha: string | undefined; ate: number } | null = null;
function podeSer(voz: Voz): boolean {
  if (!daVez || daVez.escolha !== getConfig().vozProvedor || Date.now() > daVez.ate) return true;
  return ORDEM.indexOf(voz) >= ORDEM.indexOf(daVez.voz);
}

/** Cada corte avança; quem estava no meio de uma espera confere e desiste. */
let cortes = 0;
/** A frase que vem depois da que está tocando: se a voz trocar, ela é refeita na voz nova. */
let preparada: { texto: string; humor?: Humor } | null = null;

/**
 * 25/12: nenhuma voz respondeu: a Ely fica só no texto por um tempo (cada frase esperaria tudo de
 * novo) e a tela avisa uma vez, até ela voltar a falar.
 */
const SEM_VOZ_MS = 30_000;
let semVozAte = 0;
let avisouSemVoz = false;
let ouvinteSemVoz: () => void = () => {};
export function aoFicarSemVoz(fn: () => void): void { ouvinteSemVoz = fn; }
function ficarSemVoz(): void {
  semVozAte = Date.now() + SEM_VOZ_MS;
  console.error("[TTS] nenhuma voz respondeu: fala só em texto por 30 s");
  if (avisouSemVoz) return;
  avisouSemVoz = true;
  try { ouvinteSemVoz(); } catch { /* a tela fechada não trava a fala */ }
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
  const limpo = paraOuvido(raw
    .replace(/```[\s\S]*?```/g, "trecho de código")
    // Nome curto entre crases ("Ctrl+C", "config.json") é para ser dito; código de verdade, não.
    .replace(/`([^`\n]+)`/g, (_m, c: string) => /^[\p{L}\d][\p{L}\d +.-]{0,30}$/u.test(c) ? c.replace(/([\p{L}\d])\+(?=[\p{L}\d])/gu, "$1 mais ") : "código")
    .replace(/!?\[([^\]\n]+)\]\([^)\s]+\)/g, "$1")
    .replace(/(?:https?:\/\/|\bwww\.)[^\s)>\]"']*[^\s)>\]"'.,;:!?]/gi, "o link")
    .replace(/(?<!\p{L})em o link/giu, "no link")
    .replace(/[A-Za-z]:\\[^\s,;'"<>|]+/g, "o caminho")
    .replace(/<\/?(?:br|b|i|u|p|a|em|strong|code|div|span|li|ul|ol|sub|sup|kbd|h[1-6])(?:\s[^<>\n]*)?\/?>/gi, " ")
    .replace(/^\s*#{1,6}\s+(.*?)([.!?:…]?)[ \t]*$/gm, (_m, t: string, p: string) => t + (p || "."))
    .replace(/(?<!\p{L})#{1,6}\s?/gu, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/\*([^*\s][^*\n]*)\*/g, "$1")
    .replace(/(?<![\p{L}\d])_([^_\n]+)_(?![\p{L}\d])/gu, "$1")
    .replace(/(?<=[\p{L}\d])_(?=[\p{L}\d])/gu, " ")
    .replace(/[\u{1F000}-\u{1FFFF}]|[\u{2600}-\u{27BF}]|[\u{2300}-\u{23FF}]|[\u{2B00}-\u{2BFF}]|[\u{FE00}-\u{FEFF}]|\u{20E3}|\u{200D}/gu, "")
    .replace(/[!?.]{3,}/g, ".")
    // Tabela: a linha de traços some e as células viram uma lista.
    .replace(/^[ \t]*\|?[ \t]*:?-{2,}[-:| \t]*$/gm, "")
    .replace(/^[ \t]*\|(.+)\|[ \t]*$/gm, (_m, c: string) => c.split("|").map((x) => x.trim()).filter(Boolean).join(", "))
    .replace(/[-=_*~]{3,}/g, "")
    .replace(/~~/g, "")
    // Lista e linha sem ponto no fim: uma pausa entre os itens, que antes saíam grudados.
    .replace(/([^\s.,;:!?…])\s*\n\s*(?:[-*+>•]|\d{1,2}[.)])\s+/g, "$1, ")
    .replace(/^\s*(?:[-*+>•]|\d{1,2}[.)])\s+/gm, "")
    .replace(/([^\s.,;:!?…])\s*\n\s*(?=[\p{Lu}\d])/gu, "$1, ")
    // "Ely" (o nome da assistente, 02/10) é lido "Éli" — a voz pt-BR lia "Élai", como em inglês.
    .replace(/\bEly\b/gi, "Éli")
    .replace(/\s+/g, " ")
    .replace(/ (?=[,.;:!?](?:\s|$))/g, "")
    .trim())
    // Teto DEPOIS de expandir ("16h" vira "16 horas"): folga para a parte de 1400 do celular.
    .substring(0, 2600);
  // 25/12: "😉!" vira "!", e a voz devolvia vazio: parecia que nenhuma voz funcionava.
  return /[\p{L}\d]/u.test(limpo) ? limpo : "";
}

// ── Voz para o celular (bloco 85) ────────────────────────────────────────────
// O celular falava com o `expo-speech` (a voz do Android, bem pior que a neural daqui).
// Agora ele pede o MP3 ao PC. Instância própria do MsEdgeTTS: a do `synthesize` pode estar
// no meio de uma fala na caixa de som, e `setMetadata` na mesma instância trocaria a voz
// dela no meio. Cache das últimas 20 falas: tocar de novo a mesma resposta não sintetiza.
let _ttsCelular: MsEdgeTTS | null = null;
const cacheMp3 = new Map<string, Buffer>();
/** Fase 21: o tempo de cada palavra do MP3 de mesma chave — o pulso do Lume. */
const cachePalavras = new Map<string, Palavra[]>();

/**
 * Fase 21 (bloco 214): avisa quando o áudio da Ely COMEÇA a tocar, com a duração e o tempo de
 * cada palavra.
 */
export interface AudioTocando { texto: string; durMs: number; palavras: Palavra[] }
let ouvinteAudio: (a: AudioTocando) => void = () => {};
export function aoTocarAudio(fn: (a: AudioTocando) => void): void { ouvinteAudio = fn; }
function avisarAudio(a: AudioTocando): void {
  try { ouvinteAudio(a); } catch { /* Lume fechado não trava a fala */ }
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
  return getConfig().vozProvedor !== "edge" && !!getGeminiKey() && Date.now() >= geminiLentoAte && temVozGemini();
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

/** Corta os pedidos ao Gemini que ainda não ficaram prontos: ninguém mais vai ouvir. */
function soltarGemini(): void {
  for (const [chave, { f, parar }] of fluxos) if (!f.pronto) { fluxos.delete(chave); parar.abort(); }
}

/** O primeiro som chega a tempo? Pura com o fluxo. */
export function comecouATempo(f: Fluxo, prazoMs: number): Promise<boolean> {
  return new Promise((ok) => {
    const fim = (v: boolean) => { clearTimeout(t); f.ouvintes.delete(ver); ok(v); };
    const ver = () => { if (f.pedacos.length) fim(true); else if (f.falhou || f.pronto) fim(false); };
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
  const r = await sintetizarVozGemini(limpo, voz, estilo, { prazoMs: 5500 }).catch(() => null);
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
    // Passou de 3 s: a do Edge já vai ficando pronta, para entrar na hora se esta não vier.
    let reserva: Promise<Buffer> | null = null;
    const t = setTimeout(() => { reserva = sintetizarMp3(texto, humor); reserva.catch(() => {}); }, 3000);
    const wav = await falaGemini(limpo, humor).finally(() => clearTimeout(t));
    if (wav) return { audio: wav, tipo: "audio/wav" };
    if (reserva) return { audio: await (reserva as Promise<Buffer>), tipo: "audio/mpeg" };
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

  // 25/12: o padrão da biblioteca (10 s para conectar, 60 s parada) deixava a Ely muda por meio minuto.
  if (!_ttsCelular) _ttsCelular = new MsEdgeTTS({ connectionTimeoutMs: 4000, synthesisTimeoutMs: 8000 });
  await _ttsCelular.setMetadata(voz, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
  // O pedido é XML: um "<" solto no texto derruba a síntese ("&" já virou "e" na limpeza).
  const { audioStream, metadataStream } = _ttsCelular.toStream(limpo.replace(/</g, "&lt;").replace(/>/g, "&gt;"), prosodia);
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
 * Sintetiza a próxima frase enquanto a atual toca (02/10), na MESMA voz que vai falar. Fica no
 * estúdio, em `fluxos` ou no cache do MP3, que o `synthesize` consulta antes de pedir de novo.
 */
export function preSintetizar(texto: string, humor?: Humor): void {
  const limpo = cleanTextForSpeech(texto);
  if (!limpo || Date.now() < semVozAte) return;
  preparada = { texto, humor };
  const corte = cortes;
  void (async () => {
    const noStudio = podeSer("studio") && await usaStudio();
    if (corte !== cortes) return;
    if (noStudio) pedirAoStudio(limpo); else prepararSemStudio(texto, limpo, humor);
  })();
}
function prepararSemStudio(texto: string, limpo: string, humor?: Humor): void {
  if (podeSer("gemini") && usarVozGemini()) fluxoDaFala(limpo, humor);
  else sintetizarMp3(texto, humor).catch(() => { /* o synthesize tenta de novo na hora */ });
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
  if (preparada?.texto === text) preparada = null;
  if (!clean || Date.now() < semVozAte) return;
  let parado = false;
  let soltar = () => {};
  const interrompida = new Promise<void>((r) => { soltar = r; });
  const parar = () => { if (parado) return; parado = true; pararStudio(); soltar(); };
  _cancelFn = parar;
  // Preso sem nenhum som: vale como sem voz, senão a primeira frase sumia calada.
  let relogio = setTimeout(() => { ficarSemVoz(); parar(); }, TTS_TIMEOUT_MS);
  /** Começou a sair: o prazo passa a ser o tamanho da fala. */
  const comecou = (voz: Voz, durMs: number, palavras: Palavra[] = []) => {
    if (parado) return;
    avisouSemVoz = false;
    daVez = { voz, escolha: getConfig().vozProvedor, ate: Infinity };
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
    if (daVez) daVez.ate = Date.now() + EMENDA_MS;
  }
}

/** O estúdio começa em ~1,6 s; carregando o modelo, passa de 10 s. */
const ESPERA_DO_STUDIO_MS = 4000;

/**
 * Uma frase, pela primeira voz que responder: estúdio, Gemini, Edge. A de baixo já vem vindo quando
 * a de cima demora, e o que uma voz não terminou de dizer a seguinte diz.
 */
async function falarAgora(texto: string, clean: string, humor: Humor | undefined, cancelado: () => boolean, comecou: (voz: Voz, durMs: number, palavras?: Palavra[]) => void): Promise<void> {
  const t0 = Date.now();
  /** Toca o fluxo até onde der; o que faltar, a voz de baixo diz. */
  const tocar = async (voz: Voz, f: Fluxo, ganho: number): Promise<void> => {
    console.log(`[TTS] ${voz === "studio" ? "VoiceStudio" : "Gemini"}: primeiro som em ${Date.now() - t0} ms`);
    let falta = "";
    const tocou = await falarFluxo(f, clean, ganho, (ms) => comecou(voz, ms), cancelado, (faladoMs) => {
      falta = f.falta ?? restoDaFala(clean, faladoMs);
      if (voz === "gemini") marcarGeminiLento("caiu no meio");
      if (falta) prepararSemStudio(falta, falta, humor);
    });
    if (!tocou) falta = clean;
    if (!falta || cancelado()) return;
    trocar();
    return falarAgora(falta, falta, humor, cancelado, comecou);
  };
  /** Esta voz não veio: a frase seguinte, que vinha nela, é refeita na de baixo. */
  const trocar = () => {
    if (!usarVozGemini()) soltarGemini();
    if (preparada) preSintetizar(preparada.texto, preparada.humor);
  };

  if (podeSer("studio") && await usaStudio()) {
    if (cancelado()) return;
    const f = pedirAoStudio(clean);
    const reserva = setTimeout(() => { if (!f.pedacos.length && !cancelado()) prepararSemStudio(texto, clean, humor); }, 2500);
    const veio = await comecouATempo(f, ESPERA_DO_STUDIO_MS);
    clearTimeout(reserva);
    if (cancelado()) return;
    if (veio) return tocar("studio", f, ehNoite() ? 0.7 : 1);
    if (!f.falhou && !f.pronto) falharStudio("demorou para começar");
    trocar();
  }
  if (cancelado()) return;

  let mp3: Promise<Buffer | null> | undefined;
  if (podeSer("gemini") && usarVozGemini()) {
    const { f } = fluxoDaFala(clean, humor);
    const reserva = () => (mp3 ??= mp3ComTentativas(texto, humor, () => cancelado() || f.pedacos.length > 0));
    // Demorou, ou o primeiro modelo recusou: a do Edge já vem vindo, e a troca não custa outra espera.
    const demora = setTimeout(reserva, 1300);
    const tropeco = () => { if (f.tropecou && !f.pedacos.length) void reserva(); };
    f.ouvintes.add(tropeco);
    tropeco();
    let veio = await comecouATempo(f, ESPERA_DO_GEMINI_MS);
    clearTimeout(demora);
    f.ouvintes.delete(tropeco);
    // Passou do prazo: fala quem ficar pronta primeiro.
    if (!veio && !f.falhou && !cancelado()) {
      const exigir = <T>(v: T): T => { if (!v) throw new Error("não veio"); return v; };
      veio = await Promise.any([comecouATempo(f, 12_000).then(exigir), reserva().then(exigir)]).then((v) => v === true, () => false);
    }
    if (cancelado()) return;
    if (veio) {
      geminiLento = 0;
      return tocar("gemini", f, ehNoite() ? 0.8 : 1);
    }
    marcarGeminiLento(f.falhou ? "não respondeu" : "demorou para começar");
    trocar();
  }

  const audio = await (mp3 ?? mp3ComTentativas(texto, humor, cancelado));
  if (cancelado()) return;
  if (!audio) { ficarSemVoz(); return; }
  const voz = vozUtilizavel(vozDoMomento());
  console.log(`[TTS] Edge: primeiro som em ${Date.now() - t0} ms`);
  comecou("edge", duracaoDoMp3(audio.length), cachePalavras.get(chaveMp3(voz, clean, prosodiaAgora(voz, humor))));
  await falarArquivo(audio, 1);
}

/** 25/12: quanto uma voz demora até o primeiro som, sem tocar nada (`scripts/medirVoz.mjs`). `null` = não falou. */
export async function medirVoz(texto: string, voz: string): Promise<{ voz: string; letras: number; primeiroMs: number | null; totalMs: number; falaMs: number }> {
  const limpo = cleanTextForSpeech(texto), t0 = Date.now();
  const r = (primeiroMs: number | null, falaMs: number) => ({ voz, letras: limpo.length, primeiroMs, totalMs: Date.now() - t0, falaMs });
  if (voz === "edge") {
    // Só toca com o MP3 inteiro na mão: o primeiro som é a síntese toda.
    const mp3 = await sintetizarMp3(texto).catch(() => null);
    return r(mp3 && Date.now() - t0, mp3 ? duracaoDoMp3(mp3.length) : 0);
  }
  if (voz === "studio" && !(await usaStudio())) return r(null, 0);
  const cfg = getConfig();
  const f = voz === "studio" ? pedirAoStudio(limpo) : fluxoVozGemini(limpo, vozGeminiValida(cfg.vozGemini), estiloDaFala({ noite: ehNoite(), velocidade: cfg.velocidadeFala }));
  const primeiroMs = await comecouATempo(f, 15_000) ? Date.now() - t0 : null;
  if (primeiroMs !== null) await new Promise<void>((ok) => {
    const t = setTimeout(() => fim(), 30_000);
    const fim = () => { clearTimeout(t); f.ouvintes.delete(ver); ok(); };
    const ver = () => { if (f.pronto || f.falhou) fim(); };
    f.ouvintes.add(ver);
    ver();
  });
  return r(primeiroMs, msDoFluxo(f));
}
