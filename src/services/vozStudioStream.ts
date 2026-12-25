import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import { getConfig } from "../main/config";
import { escolherPerfilStudio, VOICESTUDIO_URL, vozesDoStudio } from "./voiceStudio";

/**
 * 12/11: a voz do VoiceStudio em streaming, do jeito que o Roamies faz (é o que deixa a voz dele
 * "instantânea"). Em vez de pedir um MP3 por frase e tocar por PowerShell/MCI, abre UM WebSocket
 * em `ws://127.0.0.1:3900/ws/tts`, manda `{text, voice}` e recebe `{"type":"start",
 * "sample_rate":24000,"format":"pcm16"}`, o PCM em binário e `{"type":"done"}`.
 *
 * O PCM vai para a janela escondida do gravador, que toca com Web Audio (ver `recorder.html`):
 * sem arquivo, sem processo novo por frase. A frase seguinte é pedida enquanto a atual toca
 * (`prepararNoStudio`, chamado pelo `preSintetizar`) — o motor gera mais rápido que a fala
 * (rtf 0,43 medido), então depois da primeira não há espera.
 *
 * Medido em 12/11: ~1,6 s até o primeiro áudio, quase fixo (frase curta ou longa). Os "beats"
 * (frases curtas já gravadas, tocadas na hora) cobrem essa partida.
 */

/** Quem toca o PCM (a janela do gravador). O main registra. */
export interface Tocador {
  /** 21/12: uma fala inteira em MP3/WAV (a voz do Edge): a janela decodifica, toca e avisa `tocou`. */
  arquivo(id: string, audio: Uint8Array, ganho: number): void;
  pcm(id: string, pcm: Uint8Array, taxa: number, ganho: number): void;
  fim(id: string): void;
  parar(): void;
}

let tocador: Tocador | null = null;
let ultimoSomEm = 0;
/** Saiu som do estúdio há pouco (o beat não entra por cima de uma fala que já começou). */
export function somRecente(): boolean { return Date.now() - ultimoSomEm < 1500; }
export function registrarTocador(t: Tocador): void { tocador = t; }

/** Studio caiu (erro, demora): a fala vai pelo Gemini/Edge enquanto ele descansa. */
let ruimAte = 0;
let falhas = 0;
/** 5, 10, 20… até 30 min de descanso, conforme ele falha em seguida. Pura. */
export function pausaDoStudio(n: number): number { return Math.min(30, 5 * 2 ** (Math.max(1, n) - 1)) * 60_000; }

/**
 * 25/12: fechado, ele nem é tentado. Uma batida na porta responde em ~1 ms e vale por 15 s; quando
 * ele abre de novo, volta a falar na fala seguinte, sem o descanso da queda anterior.
 */
let porta: { em: number; aberta: boolean | null } = { em: 0, aberta: null };
let batendo: Promise<boolean> | null = null;
function portaAberta(): Promise<boolean> {
  if (ws?.readyState === WebSocket.OPEN) return Promise.resolve(true);
  if (porta.aberta !== null && Date.now() - porta.em < 15_000) return Promise.resolve(porta.aberta);
  return batendo ??= new Promise<boolean>((ok) => {
    const url = new URL(VOICESTUDIO_URL);
    const s = net.connect({ host: url.hostname, port: Number(url.port) });
    const fim = (aberta: boolean) => {
      s.destroy();
      batendo = null;
      if (aberta !== porta.aberta) {
        console.log(`[TTS] VoiceStudio ${aberta ? "aberto: a voz é a dele" : "fechado: quem fala é a outra voz"}`);
        if (aberta) { falhas = 0; ruimAte = 0; }
      }
      porta = { em: Date.now(), aberta };
      ok(aberta);
    };
    s.setTimeout(300, () => fim(false));
    s.once("connect", () => fim(true));
    s.once("error", () => fim(false));
  });
}

/** O motor escolhido é o VoiceStudio, ele está aberto e não falhou há pouco. */
export async function usaStudio(): Promise<boolean> {
  return getConfig().vozProvedor === "voicestudio" && tocador !== null && await portaAberta() && Date.now() >= ruimAte;
}

/**
 * PCM16 chega em pedaços que podem cortar uma amostra no meio: o byte que sobra passa para o
 * próximo pedaço (o `whole()` do Roamies). Pura, para teste.
 */
export function juntarPcm(sobra: number | null, pedaco: Uint8Array): { pcm: Uint8Array; sobra: number | null } {
  let b = pedaco;
  if (sobra !== null) {
    const c = new Uint8Array(b.length + 1);
    c[0] = sobra;
    c.set(b, 1);
    b = c;
  }
  if (b.length % 2) return { pcm: b.subarray(0, b.length - 1), sobra: b[b.length - 1] };
  return { pcm: b, sobra: null };
}

/** Uma fala chegando em PCM: os pedaços que já vieram e quem quer os próximos. */
export interface Fluxo {
  pedacos: Uint8Array[];
  taxa: number;
  pronto: boolean;
  falhou: boolean;
  /** O primeiro modelo recusou e outro está tentando: vai demorar mais que o normal. */
  tropecou?: boolean;
  /** Caiu no meio: o que ficou por dizer, para quem sabe (o Gemini, que pode ter tentado duas vezes). */
  falta?: string;
  ouvintes: Set<() => void>;
}
export function novoFluxo(taxa = 24000): Fluxo { return { pedacos: [], taxa, pronto: false, falhou: false, ouvintes: new Set() }; }
export function avisarFluxo(p: Fluxo): void { for (const f of [...p.ouvintes]) f(); }
/** Quanto de fala já chegou (ms). */
export function msDoFluxo(p: Fluxo): number { return Math.round(p.pedacos.reduce((n, c) => n + c.length / 2, 0) / p.taxa * 1000); }

/** Uma frase pedida ao estúdio. */
interface Pedido extends Fluxo { texto: string }

const pedidos = new Map<string, Pedido>();
const filaEnvio: Pedido[] = [];
let ws: WebSocket | null = null;
let abrindo: Promise<boolean> | null = null;
let atual: Pedido | null = null;
let sobra: number | null = null;
let prazo: NodeJS.Timeout | null = null;
let perfil: { em: number; id: string | null } | null = null;
/** Começou a chegar e parou: depois disto a frase é dada como caída. */
const PARADO_MS = 5000;

/** Solta a conexão sem que o fim dela conte como queda. */
function desligar(): void {
  const s = ws;
  ws = null;
  if (!s) return;
  s.onopen = s.onerror = s.onclose = s.onmessage = null;
  try { s.close(); } catch { /* já fechado */ }
}

/** Larga o que ainda ia ser gerado. O que já ficou pronto continua guardado. */
function largarPedidos(): void {
  desarmar();
  const largados = [atual, ...filaEnvio].filter((p): p is Pedido => p !== null);
  // No meio de uma frase, só fechando a conexão ele para de gerar.
  if (atual) desligar();
  filaEnvio.length = 0;
  atual = null;
  for (const p of largados) { p.falhou = true; pedidos.delete(p.texto); avisarFluxo(p); }
}

/** O estúdio caiu ou demorou: larga tudo e descansa. A conta zera numa frase gerada até o fim. */
export function falharStudio(motivo: string): void {
  // Já descansando: é a mesma queda (a fala desistiu, e depois a conexão também). Conta uma vez.
  if (Date.now() >= ruimAte) {
    ruimAte = Date.now() + pausaDoStudio(++falhas);
    porta.em = 0;
    console.warn(`[TTS] VoiceStudio: ${motivo}; a outra voz fala por ${Math.round((ruimAte - Date.now()) / 60_000)} min`);
  }
  desligar();
  largarPedidos();
}

function armar(ms: number, motivo: string): void {
  if (prazo) clearTimeout(prazo);
  prazo = setTimeout(() => falharStudio(motivo), ms);
}
function desarmar(): void { if (prazo) { clearTimeout(prazo); prazo = null; } }

async function perfilAtual(): Promise<string | null> {
  if (perfil && Date.now() - perfil.em < 60_000) return perfil.id;
  const vozes = await vozesDoStudio();
  perfil = { em: Date.now(), id: vozes ? escolherPerfilStudio(getConfig().voiceStudioVoz ?? "", vozes) : null };
  return perfil.id;
}

function abrir(): Promise<boolean> {
  if (ws && ws.readyState === WebSocket.OPEN) return Promise.resolve(true);
  if (abrindo) return abrindo;
  abrindo = new Promise<boolean>((ok) => {
    let s: WebSocket;
    try { s = new WebSocket(`${VOICESTUDIO_URL.replace(/^http/, "ws")}/ws/tts`); } catch { falharStudio("não abriu"); ok(false); return; }
    s.binaryType = "arraybuffer";
    const naoAbriu = (motivo: string) => { clearTimeout(t); s.onopen = s.onerror = s.onclose = null; s.close(); falharStudio(motivo); ok(false); };
    const t = setTimeout(() => naoAbriu("não respondeu ao abrir"), 5000);
    s.onerror = () => naoAbriu("conexão caiu");
    s.onclose = () => naoAbriu("conexão caiu");
    s.onopen = () => {
      clearTimeout(t);
      ws = s;
      // Fechou sem ninguém falando (ele saiu do programa): não é falha, só some.
      s.onerror = s.onclose = () => { if (ws !== s) return; ws = null; porta.em = 0; if (atual) falharStudio("fechou no meio"); };
      ok(true);
      void bombear();
    };
    s.onmessage = (e) => {
      const p = atual;
      if (!p) return;
      if (typeof e.data === "string") {
        let m: { type?: string; sample_rate?: number; detail?: string };
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.type === "start") { p.taxa = Number(m.sample_rate) || 24000; sobra = null; }
        else if (m.type === "done") { desarmar(); falhas = 0; p.pronto = true; avisarFluxo(p); atual = null; bombear(); }
        else if (m.type === "error") falharStudio(`erro: ${String(m.detail ?? "").slice(0, 120)}`);
        return;
      }
      const j = juntarPcm(sobra, new Uint8Array(e.data as ArrayBuffer));
      sobra = j.sobra;
      if (j.pcm.length) { p.pedacos.push(j.pcm); armar(PARADO_MS, "parou no meio da frase"); avisarFluxo(p); }
    };
  }).finally(() => { abrindo = null; });
  return abrindo;
}

async function bombear(): Promise<void> {
  if (atual || !filaEnvio.length) return;
  if (!ws || ws.readyState !== WebSocket.OPEN) { if (!(await abrir())) return; }
  if (atual || !filaEnvio.length || !ws) return;
  const p = filaEnvio.shift()!;
  atual = p;
  sobra = null;
  const voz = await perfilAtual();
  // Mandaram parar (ou ele fechou) enquanto a voz era escolhida.
  if (atual !== p || !ws) return;
  try { ws.send(JSON.stringify({ text: p.texto, ...(voz ? { voice: voz } : {}) })); } catch { falharStudio("envio falhou"); return; }
  // A primeira fala carrega o modelo na GPU: prazo largo.
  armar(60_000, "demorou demais");
}

/** Pede a frase ao estúdio (ou devolve a que já foi pedida). */
export function pedirAoStudio(texto: string): Fluxo {
  return pedir(texto.trim());
}

function pedir(texto: string): Pedido {
  const ja = pedidos.get(texto);
  if (ja && !ja.falhou) return ja;
  const p: Pedido = { texto, ...novoFluxo() };
  pedidos.set(texto, p);
  // Guarda só as últimas frases (a fila de fala pede uma à frente).
  if (pedidos.size > 12) pedidos.delete(pedidos.keys().next().value as string);
  filaEnvio.push(p);
  void bombear();
  return p;
}

let idAtual = "";

/** Toca um MP3/WAV inteiro. `false` = não há onde tocar. */
export function falarArquivo(audio: Uint8Array, ganho: number): Promise<boolean> {
  const t = tocador;
  if (!t) return Promise.resolve(false);
  const id = crypto.randomUUID();
  idAtual = id;
  return new Promise((ok) => { esperarTocar.set(id, () => ok(true)); t.arquivo(id, audio, ganho); });
}

/**
 * Toca uma fala que ainda está chegando. `true` = tocou (ou foi interrompida); `false` = falhou antes
 * de sair som. `aoComecar` recebe a duração estimada. Caiu no meio: `aoCair` recebe na hora quanto
 * já saiu, e a promessa resolve quando esse pedaço termina de tocar.
 */
export function falarFluxo(p: Fluxo, texto: string, ganho: number, aoComecar: (durMs: number) => void, cancelado: () => boolean, aoCair?: (faladoMs: number) => void): Promise<boolean> {
  const t = tocador;
  if (!t) return Promise.resolve(false);
  const id = crypto.randomUUID();
  idAtual = id;
  return new Promise<boolean>((ok) => {
    let enviados = 0;
    let comecou = false;
    const passo = () => {
      if (cancelado() || idAtual !== id) { p.ouvintes.delete(passo); ok(true); return; }
      if (p.falhou && !comecou) { p.ouvintes.delete(passo); ok(false); return; }
      while (enviados < p.pedacos.length) {
        const pcm = p.pedacos[enviados++];
        t.pcm(id, pcm, p.taxa, ganho);
        ultimoSomEm = Date.now();
        if (!comecou) {
          comecou = true;
          // Pronto: a duração é exata; senão, pelo texto (~70 ms por letra falada, medido no motor).
          aoComecar(p.pronto ? msDoFluxo(p) : Math.max(800, texto.length * 70));
        }
      }
      if (p.pronto || p.falhou) {
        p.ouvintes.delete(passo);
        if (p.falhou) aoCair?.(msDoFluxo(p));
        esperarTocar.set(id, () => ok(true));
        t.fim(id);
      }
    };
    p.ouvintes.add(passo);
    passo();
  });
}

/** O tocador terminou de tocar tudo daquele id (ou foi parado). */
const esperarTocar = new Map<string, () => void>();
export function tocou(id: string): void {
  const f = esperarTocar.get(id);
  esperarTocar.delete(id);
  f?.();
}

/** Interromper: cala o tocador, solta quem esperava e larga o que o estúdio ainda ia gerar. */
export function pararStudio(): void {
  idAtual = "";
  largarPedidos();
  tocador?.parar();
  for (const f of esperarTocar.values()) f();
  esperarTocar.clear();
}

// ── beats (12/11, o outro truque do Roamies) ─────────────────────────────────────────────
// Frases curtas já gravadas, que tocam no mesmo instante em que a transcrição volta: tapam o
// 1,6 s de partida do motor. Geradas no estúdio na primeira vez e guardadas como PCM.

export const BEATS = ["Certo.", "Um segundo.", "Já vejo.", "Deixa eu ver.", "Tá bom.", "Hum, certo.", "Só um instante."] as const;

let pastaBeats = "";
let ultimoBeat = -1;

/** Sorteia o índice do próximo beat, sem repetir o último. Pura com o sorteio injetado. */
export function proximoBeat(ultimo: number, total: number, sorteio = Math.random()): number {
  if (total <= 1) return 0;
  const i = Math.floor(sorteio * (total - 1));
  return i >= ultimo && ultimo >= 0 ? i + 1 : i;
}

function arquivoBeat(frase: string, voz: string): string {
  const h = crypto.createHash("sha1").update(`${voz}|${frase}`).digest("hex").slice(0, 16);
  return path.join(pastaBeats, `${h}.pcm`);
}

/** Na abertura: grava os beats que faltam (um por vez, sem pressa). */
export async function prepararBeats(pasta: string): Promise<void> {
  pastaBeats = pasta;
  if (!(await usaStudio()) || !(await abrir())) return;
  const voz = (await perfilAtual()) ?? "padrao";
  try { fs.mkdirSync(pasta, { recursive: true }); } catch { return; }
  for (const frase of BEATS) {
    const arq = arquivoBeat(frase, voz);
    if (fs.existsSync(arq)) continue;
    const p = pedir(frase);
    await new Promise<void>((ok) => {
      const ver = () => { if (p.pronto || p.falhou) { p.ouvintes.delete(ver); ok(); } };
      p.ouvintes.add(ver);
      ver();
    });
    if (p.falhou) return;
    // 4 bytes de taxa + o PCM.
    const cab = Buffer.alloc(4);
    cab.writeUInt32LE(p.taxa, 0);
    try { fs.writeFileSync(arq, Buffer.concat([cab, ...p.pedacos.map((c) => Buffer.from(c))])); } catch { return; }
  }
}

/** Toca um beat agora, se houver gravado. `true` = tocou. */
export function tocarBeat(ganho: number): boolean {
  // Só com a conexão viva: um "Certo." do estúdio antes de uma resposta em outra voz são duas vozes.
  if (getConfig().vozProvedor !== "voicestudio" || ws?.readyState !== WebSocket.OPEN || !tocador || !pastaBeats) return false;
  const voz = perfil?.id ?? "padrao";
  const i = proximoBeat(ultimoBeat, BEATS.length);
  let buf: Buffer;
  try { buf = fs.readFileSync(arquivoBeat(BEATS[i], voz)); } catch { return false; }
  if (buf.length < 8) return false;
  ultimoBeat = i;
  const id = `beat-${Date.now()}`;
  tocador.pcm(id, new Uint8Array(buf.subarray(4)), buf.readUInt32LE(0), ganho);
  tocador.fim(id);
  return true;
}
