import { MaosDoWindows } from "./maos";
import type { Lido } from "./leitura";
import { BrowserWindow } from "electron";
import * as path from "node:path";
import { acharValor, FILA, localizar, MODELO_LOCAL, pensar, ver, type Cerebro } from "./cerebro";
import { jogar } from "./jogos/jogar";
import { abrirFoto, folha, motor, pedaco } from "./jogos/olhos";
import { jogoDoPedido } from "./jogos/pedido";
import { maosDe, rodarNaTela, type Cabeca, type ResultadoDaProva } from "./provasCiclo";
import { GRUPOS, PROVAS, type Prova } from "./provasLista";
import type { Foto } from "./tipos";

/**
 * As provas do Lume (24/12): pedidos em telas de mentira, com o cérebro e o ciclo de verdade, sem
 * tocar no mouse nem na tela do computador. A lista está em provasLista.ts; aqui ficam a janela
 * escondida, os jogos e a fila.
 */
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Partidas inteiras em jogos de mentira: a cena vem de jogos.html. */
const JOGOS: Prova[] = [
  ["xadrez de brancas", "xadrez-brancas-3", "joga xadrez contra o computador", (s) => s.fim === "ganhei"],
  ["xadrez de pretas", "xadrez-pretas-8", "joga essa partida de xadrez", (s) => s.fim === "ganhei"],
  ["xadrez no meio", "xadrez-meio-5", "continua a partida de xadrez pra mim", (s) => s.fim === "ganhei"],
  ["damas", "damas-x-4", "joga damas", (s) => s.fim === "ganhei"],
  ["jogo da velha", "velha-x-9", "joga o jogo da velha", (s) => s.fim === "ganhei" || s.fim === "velha"],
  ["2048", "2048-x-6", "joga 2048", (s) => s.maior >= 512],
  ["sudoku", "sudoku", "resolve o sudoku", (s) => s.t === s.certa],
  ["campo minado", "minado-x-12", "joga campo minado", (s, x) => s.fim === "ganhei" || (s.fim === "explodiu" && x.passos.some((p) => /chute/.test(p)))],
  ["Termo", "termo-pedra", "joga o termo", (s) => s.fim === "acertei"],
  ["Termo 2", "termo-livro", "resolve o termo", (s) => s.fim === "acertei"],
  // Mão fraca pagando caro, desiste; mão forte nunca desiste.
  ["pôquer", "poker-x-21", "joga poker com fichas de mentira", (s) => s.fim && s.log.length === 4 && s.log.every(([a, c, p]: [string, number, number]) => (a === "desistir" ? p > 0 && c < 55 : a === "passar" && !p || c > 20))],
  ["GeoGuessr", "geo", "joga geoguessr", (s) => s.fim === "Brasil"],
  // As duas em que ele travou em 24/12: botões que são só desenho, e a tela de Continuar antes da rua.
  ["pôquer desenhado", "poker-tela-21", "joga poker aí", (s) => s.fim && s.log.length === 4],
  ["GeoGuessr parado", "geo-continuar", "joga o geoguessr, pode ser solo", (s) => s.comecou === 1 && s.fim === "Brasil"],
];
/** Sites de verdade, numa janela fora da tela: só rodam quando chamados pelo nome. */
const NO_SITE: Prova[] = [["OpenGuessr", "https://openguessr.com/", "joga openguessr", () => true, { resposta: /^Chutei/ }], ["OpenGuessr ajuda", "https://openguessr.com/", "me ajuda no openguessr", (_s, x) => !x.mexeu, { resposta: /^Parece/ }]];
const ehJogo = (nome: string) => [...JOGOS, ...NO_SITE].some((p) => p[0] === nome);
/** Pula a apresentação e começa uma partida sozinho. */
async function abrirSite(win: BrowserWindow, url: string): Promise<void> {
  await win.loadURL(url); await pausa(5000);
  for (const t of ["skip to menu", "World"]) { await win.webContents.executeJavaScript(`[...document.querySelectorAll("button,a,div,span,p")].filter((e)=>e.offsetParent&&e.children.length<4&&e.textContent.trim().length<40&&e.textContent.includes(${JSON.stringify(t)})).pop()?.click()`, true); await pausa(5000); }
}

/** A foto de uma janela fora da tela às vezes nunca chega: pede outra. */
async function capturar(win: BrowserWindow): Promise<Electron.NativeImage> {
  for (let i = 0; i < 4; i++) {
    const f = await Promise.race([win.webContents.capturePage(), pausa(2500).then(() => null)]);
    if (f) return f;
    win.webContents.invalidate();
  }
  throw new Error("sem foto da página");
}

async function fotografar(win: BrowserWindow): Promise<Foto> {
  const i = (await capturar(win)).resize({ width: 1280, height: 720 }), b = i.resize({ width: 64, height: 36 }).toBitmap();
  return { jpg: i.toJPEG(80).toString("base64"), w: 1280, h: 720, mini: Buffer.from(Array.from({ length: 64 * 36 }, (_, k) => b[k * 4 + 1])).toString("base64") };
}

/** Quem lê o texto das fotos nas provas: não toca em nada. */
let leitor: MaosDoWindows | null = null;
const CAIU = "a página de mentira caiu";
async function prova(p: Prova, c: Cerebro, o: OpcoesDasProvas): Promise<ResultadoDaProva> {
  const [nome, cena, pedido, , e] = p;
  const win = new BrowserWindow({ width: 1280, height: 720, show: false, useContentSize: true, webPreferences: { offscreen: true, sandbox: true } });
  // A página de mentira caiu: não é erro do Lume, a prova recomeça (ver rodarProvas).
  const caiu = new Promise<never>((_ok, nao) => win.webContents.on("render-process-gone", (_e, d) => nao(new Error(`${CAIU} (${d.reason})`))));
  caiu.catch(() => {});
  try {
    const partida = ehJogo(nome) ? jogoDoPedido(String(pedido)) : null;
    if (cena.startsWith("https:")) await abrirSite(win, cena);
    else { await win.loadFile(path.join(__dirname, `../../lume/${ehJogo(nome) ? "jogos" : "mundo"}.html`), { hash: cena }); await pausa(200); }
    const cabeca: Cabeca = o.cabeca?.(p) ?? { pensar: (d, s, ler) => pensar(d, s, ler, c), localizar: (q, jpg, s) => localizar(q, jpg, s, c), achar: (q, parte, t, s) => acharValor(q, parte, t, s, c) };
    return await Promise.race([caiu, rodarNaTela(p, maosDe(win.webContents, () => fotografar(win), e?.bloqueado), {
      cabeca, lerFoto: (jpg) => leitor!.pedir<Lido>("ler", { jpg }).catch(() => null), celular: o.celular, soCerebro: o.soCerebro, prazo: o.prazo ?? (partida ? 600 : undefined), aoVer: o.aoVer && ((volta, jpg) => o.aoVer!(nome, volta, jpg)),
      jogar: partida ? async (d, x) => { const r = await jogar(partida, { ...d, abrirFoto, folha, pedaco, motor, ver: async (q, esquema, jpg, s, onde) => { x.voltas++; const t0 = Date.now(); try { return await ver(q, esquema, jpg, s, onde, c); } finally { x.pensou += Date.now() - t0; } } }); return r ?? { fim: "erro", texto: "não achou o jogo" }; } : undefined,
    })]);
  } finally { win.destroy(); }
}

export const nomesDasProvas = (grupo?: string): string[] => (grupo ? GRUPOS[grupo] ?? [] : PROVAS).map((p) => p[0]);
const grupoDe = (p: Prova): string => Object.keys(GRUPOS).find((g) => GRUPOS[g].includes(p)) ?? "jogos";

export interface OpcoesDasProvas {
  nomes?: string[]; /** base, armadilhas, telas ou seguidas. */ grupo?: string; jogos?: boolean; local?: boolean; celular?: boolean; modelo?: string;
  /** Segundos de cada prova, no lugar do prazo dela. */
  prazo?: number;
  aoFim?: (r: ResultadoDaProva) => void;
  /** Um cérebro de mentira, para conferir as próprias provas. */
  cabeca?: (p: Prova) => Cabeca;
  soCerebro?: boolean;
  aoVer?: (nome: string, volta: number, jpg: string) => void;
}
/** Uma por vez: em paralelo, o limite por minuto das chaves grátis estragaria os tempos. */
export async function rodarProvas(o: OpcoesDasProvas = {}): Promise<ResultadoDaProva[]> {
  const vazio = { pensar: [], mirar: [] }, c: Cerebro = o.local ? { fila: vazio, local: { provedor: "ollama", modelo: o.modelo ?? MODELO_LOCAL } }
    : { local: null, ...(o.modelo ? { fila: { pensar: FILA.pensar.filter((x) => x.modelo === o.modelo), mirar: FILA.mirar }, semFoto: FILA.pensar.some((x) => x.modelo === o.modelo && x.soTexto) } : {}) };
  if (o.grupo && !GRUPOS[o.grupo]) throw new Error(`Não existe o grupo "${o.grupo}". Os grupos: ${Object.keys(GRUPOS).join(", ")}.`);
  const saida: ResultadoDaProva[] = [], dele = leitor = new MaosDoWindows(true);
  try {
  for (const p of o.jogos ? [...JOGOS, ...NO_SITE.filter((x) => o.nomes?.includes(x[0]))] : o.grupo ? GRUPOS[o.grupo] : PROVAS) {
    if (o.nomes?.length && !o.nomes.includes(p[0])) continue;
    const r = await prova(p, c, o).catch((e: Error) => { if (!e.message.startsWith(CAIU)) throw e; console.warn(`[lume] ${p[0]}: ${e.message}, repetindo`); return prova(p, c, o); }).catch((e: Error): ResultadoDaProva => ({ nome: p[0], ok: false, porque: "a prova quebrou", dano: "", ms: 0, voltas: 0, msPorVolta: 0, primeiroMs: 0, fim: "erro", texto: e.message.slice(0, 200), passos: [], estado: "" }));
    r.grupo = grupoDe(p);
    saida.push(r); o.aoFim?.(r);
  }
  } finally { dele.fechar(); if (leitor === dele) leitor = null; }
  return saida;
}

let andamento: { rodando: boolean; feitas: ResultadoDaProva[]; erro?: string } = { rodando: false, feitas: [] };
export const andamentoDasProvas = () => andamento;
export function comecarProvas(o: OpcoesDasProvas): void {
  if (andamento.rodando) return;
  const a: typeof andamento = andamento = { rodando: true, feitas: [] };
  void rodarProvas({ ...o, aoFim: (r) => a.feitas.push(r) }).catch((e: Error) => { a.erro = e.message; }).finally(() => { a.rodando = false; });
}
