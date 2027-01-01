import { app, BrowserWindow, ipcMain, screen, shell } from "electron";
import * as path from "node:path";
import { aparenciaDoLume, ehDaJanela, enviarAJanela } from "./lumeJanela";

/**
 * O Lume por cima da tela (24/12): Ctrl+Shift+Page Down em qualquer programa e a cápsula aparece onde ele a
 * deixou, ouvindo. O caminho do cursor, as marcas e os cartões vão por cima dos programas.
 *
 * A janela é uma CAMADA TRANSPARENTE do tamanho da área de trabalho do monitor do cursor. O main lê a
 * posição do cursor e o renderer diz quando ele está em cima de algo clicável (a camada deixa de
 * ignorar o mouse); no resto da tela o clique atravessa.
 */

export interface Area { x: number; y: number; width: number; height: number }

/** O cursor na coordenada da camada (que cobre `area`). Pura. */
export function relativoNaArea(pt: { x: number; y: number }, area: Area): { x: number; y: number } {
  return { x: pt.x - area.x, y: pt.y - area.y };
}

/** Mesma área? (o monitor do cursor mudou → a camada vai junto). Pura. */
export function mesmaArea(a: Area | null, b: Area): boolean {
  return !!a && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

let janela: BrowserWindow | null = null;
let aberta = false;
let area: Area | null = null;
let seguidor: NodeJS.Timeout | null = null;
let ultimo = { x: NaN, y: NaN };

/** A área (monitor) que a camada cobre agora — as marcas na tela são relativas a ela. */
export function areaDaCamada(): Area | null { return area; }

/** Na tela, contando o instante em que está sumindo. */
export function camadaVisivel(): boolean { return !!janela && !janela.isDestroyed() && janela.isVisible(); }
export function camadaAberta(): boolean { return aberta && camadaVisivel(); }

/** Manda um evento à cápsula e à janela do Lume, a que estiver aberta (o espelho do dashboard). */
export function enviarAoLume(canal: string, ...args: unknown[]): void {
  enviarAJanela(canal, ...args);
  if (!camadaAberta()) {
    // Fechada no meio: ela precisa saber que acabou, senão volta achando que ainda trabalha.
    const e = args[0] as { trabalhando?: boolean } | undefined;
    if (canal === "lume:tarefa" && e && !e.trabalhando) naCamada("lume:sossego");
    return;
  }
  try { janela!.webContents.send(canal, ...args); } catch { /* fechando */ }
}

// ── ao vivo: a conversa mora na cápsula (está sempre criada) e a janela do Lume só liga e desliga ──
let vivo = false;
export const lumeAoVivo = (): boolean => vivo;
function naCamada(canal: string, ...args: unknown[]): void { if (janela && !janela.isDestroyed()) janela.webContents.send(canal, ...args); }
/** Um aviso da tarefa ou, com `dele`, algo que ele escreveu durante a conversa. */
export const avisarAoVivo = (texto: string, dele = false): void => naCamada("lume:aovivo-aviso", texto, dele);
export function ligarLumeAoVivo(sim: boolean): void { if (sim !== vivo) naCamada("lume:aovivo-ligar", sim); }

/** Cria a camada escondida (na abertura do app) — chamar o atalho depois é instantâneo. */
export function criarCamada(): BrowserWindow {
  if (janela && !janela.isDestroyed()) return janela;
  const wa = screen.getPrimaryDisplay().workArea;
  janela = new BrowserWindow({
    x: wa.x, y: wa.y, width: wa.width, height: wa.height,
    show: false, frame: false, transparent: true, backgroundColor: "#00000000",
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, hasShadow: false, alwaysOnTop: true, title: "Lume", type: "toolbar",
    // 13/11: NUNCA ativa (como a camada do Roamies): clicar na cápsula, no microfone ou num cartão não
    // tira o foco do programa dele, e o "escreve aqui" acha o campo onde o cursor estava. Só o campo
    // de digitar liga o foco, e devolve ao mandar.
    focusable: false,
    webPreferences: {
      preload: path.join(__dirname, "../renderer/preload-lume.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: !app.isPackaged,
      backgroundThrottling: false,
      // A conversa ao vivo toca aqui, mesmo ligada pela janela do Lume (sem clique nesta).
      autoplayPolicy: "no-user-gesture-required",
    },
  });
  janela.setAlwaysOnTop(true, "screen-saver");
  janela.setMenu(null);
  janela.setIgnoreMouseEvents(true, { forward: true });
  janela.loadFile(path.join(__dirname, "../renderer/lume.html"));
  janela.on("closed", () => { janela = null; aberta = false; pararDeSeguir(); });
  janela.webContents.on("render-process-gone", () => { try { janela?.destroy(); } catch { /* já foi */ } janela = null; aberta = false; vivo = false; pararDeSeguir(); });
  return janela;
}

/** Põe a camada sobre o monitor de `pt` (se mudou). Devolve a área. */
function cobrirMonitorDe(w: BrowserWindow, pt: { x: number; y: number }): Area {
  const wa = screen.getDisplayNearestPoint(pt).workArea;
  if (!mesmaArea(area, wa)) {
    area = { x: wa.x, y: wa.y, width: wa.width, height: wa.height };
    w.setBounds(area);
  }
  return area!;
}

/** Barra do Windows escondida, ou trocada por outra que não reserva lugar: ela aparece na beirada, por cima da cápsula. */
export function folgaEmbaixo(tela: Area, util: Area): number { return tela.y + tela.height - (util.y + util.height) < 8 ? 64 : 0; }
const medidas = (a: Area, pt: { x: number; y: number }) => ({ w: a.width, h: a.height, pe: folgaEmbaixo(screen.getDisplayNearestPoint(pt).bounds, a) });

/** A posição do cursor, ~60×/s, enquanto aberta (só manda quando muda). */
function seguir(): void {
  pararDeSeguir();
  let voltas = 0;
  seguidor = setInterval(() => {
    if (!camadaAberta()) { pararDeSeguir(); return; }
    // Outra barra que também fica por cima de tudo engolia o clique: a cápsula volta para a frente.
    if (++voltas % 40 === 0) janela!.moveTop();
    const pt = screen.getCursorScreenPoint();
    if (pt.x === ultimo.x && pt.y === ultimo.y) return;
    ultimo = pt;
    const antes = area;
    const a = cobrirMonitorDe(janela!, pt);
    janela!.webContents.send("lume:cursor", { ...relativoNaArea(pt, a), ...(antes !== a ? { tela: medidas(a, pt) } : {}) });
  }, 24);
}
function pararDeSeguir(): void { if (seguidor) { clearInterval(seguidor); seguidor = null; } }

/** Fora da foto da tela enquanto ele trabalha (a cápsula tapa o que está embaixo). */
let olhando = false;
export function protegerCamada(sim: boolean): void { if (janela && !janela.isDestroyed()) janela.setContentProtection(sim || olhando); }

export function mudarAparencia(): void { enviarAoLume("lume:tema", aparenciaDoLume()); }

/** Mostra a cápsula, sem tirar o foco do programa dele. */
export function abrirCamada(): void {
  const w = criarCamada();
  const pt = screen.getCursorScreenPoint();
  const a = cobrirMonitorDe(w, pt);
  aberta = true;
  ultimo = { x: NaN, y: NaN }; // manda já: parado em cima de um botão, o clique atravessava
  const mandar = () => w.webContents.send("lume:abrir", { ...aparenciaDoLume(), cursor: relativoNaArea(pt, a), tela: medidas(a, pt) });
  if (w.webContents.isLoading()) w.webContents.once("did-finish-load", mandar);
  else mandar();
  w.setIgnoreMouseEvents(true, { forward: true });
  w.showInactive();
  w.setAlwaysOnTop(true, "screen-saver");
  seguir();
}

/** Devolve a camada ao "nunca ativa" (depois de digitar). */
function soltarFoco(): void {
  if (!janela || janela.isDestroyed()) return;
  janela.setFocusable(false);
  janela.blur();
}

export function fecharCamada(): void {
  aberta = false;
  soltarFoco();
  pararDeSeguir();
  if (!janela || janela.isDestroyed()) return;
  janela.webContents.send("lume:fechar");
  janela.setIgnoreMouseEvents(true, { forward: true });
  // A saída anima no renderer; depois esconde de verdade.
  setTimeout(() => { if (!aberta && janela && !janela.isDestroyed()) janela.hide(); }, 260);
}

export interface AcoesDoLume {
  digitar(texto: string): void;
  parar(): void;
  fechar(): void;
  ouvir(): void;
  janela(): void;
  confirmar?(id: string, sim: boolean): void;
  apontar?(x: number, y: number): void;
  /** O ao vivo ligou, desligou ou não abriu (`falhou`). */
  aoVivo?(ligado: boolean, falhou: boolean): void;
  /** Uma fala da conversa ao vivo. */
  fala?(dele: boolean, texto: string): void;
  telaGrande?(programa: string): void;
  salvarTela?(programa: string): void;
}

export function registrarIpcDoLume(acoes: AcoesDoLume): void {
  const daCamada = (e: { sender: Electron.WebContents }) => !!janela && !janela.isDestroyed() && e.sender === janela.webContents;
  const deLa = (e: Electron.IpcMainEvent) => daCamada(e) || ehDaJanela(e.sender);
  ipcMain.on("lume:ouvir", (e) => { if (deLa(e)) acoes.ouvir(); });
  ipcMain.on("lume:parar", (e) => { if (deLa(e)) acoes.parar(); });
  ipcMain.on("lume:aovivo", (e) => { if (deLa(e)) ligarLumeAoVivo(!vivo); });
  ipcMain.handle("lume:aovivo-config", async (e) => (daCamada(e) ? (await import("../services/liveGemini")).configDoAoVivo({ lume: true }) : null));
  ipcMain.on("lume:aovivo-estado", (e, ligado: unknown, falhou: unknown) => {
    if (!daCamada(e)) return;
    vivo = ligado === true;
    naCamada("lume:aovivo-estado", vivo); enviarAJanela("lume:aovivo-estado", vivo);
    acoes.aoVivo?.(vivo, falhou === true);
  });
  // O olho: só ele liga, e só com a conversa aberta. Ligado, a cápsula fica fora da imagem.
  ipcMain.on("lume:olho", (e) => { if (deLa(e) && vivo) naCamada("lume:olho-ligar", !olhando); });
  ipcMain.on("lume:olho-estado", (e, sim: unknown) => {
    if (!daCamada(e) || olhando === (sim === true)) return;
    olhando = sim === true; protegerCamada(false);
    if (!olhando) void import("./olhoDoLume").then((o) => o.fecharOlho("pc"));
    naCamada("lume:olho-estado", olhando); enviarAJanela("lume:olho-estado", olhando);
  });
  ipcMain.handle("lume:olhar", async (e) => (daCamada(e) && olhando ? (await import("./olhoDoLume")).olhar("pc") : null));
  ipcMain.on("lume:aovivo-fala", (e, dele: unknown, texto: unknown) => { if (daCamada(e) && typeof texto === "string" && texto.trim()) acoes.fala?.(dele === true, texto.trim().slice(0, 4000)); });
  ipcMain.on("lume:janela", (e) => { if (daCamada(e)) acoes.janela(); });
  // Cursor em cima de algo clicável (cápsula, cartão, campo): a camada recebe o mouse; fora, atravessa.
  ipcMain.on("lume:mouse", (e, dentro: unknown) => {
    if (daCamada(e)) janela!.setIgnoreMouseEvents(dentro !== true, { forward: true });
  });
  // O teclado da cápsula: agora sim pega o foco (para digitar).
  // Só o teclado: com o mouse a camada continua como o renderer disse. Antes ela passava a receber o mouse
  // na tela inteira, e uma pergunta do Lume deixava o PC sem responder a clique nenhum (24/12).
  ipcMain.on("lume:focar", (e) => { if (daCamada(e)) { janela!.setFocusable(true); janela!.focus(); } });
  ipcMain.on("lume:soltar", (e) => { if (daCamada(e)) soltarFoco(); });
  // Um toque na prévia da janela: o lugar que ele está mostrando, de 0 a 1 da tela.
  ipcMain.on("lume:apontar", (e, x: unknown, y: unknown) => {
    if (ehDaJanela(e.sender) && typeof x === "number" && typeof y === "number" && x >= 0 && x <= 1 && y >= 0 && y <= 1) acoes.apontar?.(x, y);
  });
  ipcMain.on("lume:fechar", (e) => { if (daCamada(e)) { acoes.fechar(); fecharCamada(); } });
  // 13/11: a resposta ao "posso fazer isso?" (ação destrutiva no guia de tela).
  ipcMain.on("lume:confirmacao", (e, id: unknown, sim: unknown) => {
    if (deLa(e) && typeof id === "string") acoes.confirmar?.(id, sim === true);
  });
  // 13/11: botão "abrir" de um cartão — só https, no navegador padrão.
  ipcMain.on("lume:abrir-link", (e, url: unknown) => {
    if (deLa(e) && typeof url === "string" && /^https:\/\/[^\s]+$/.test(url) && url.length < 2000) void shell.openExternal(url);
  });
  // 14/11: a tela gerada na cápsula — abrir grande (no ELYSIUM) e salvar.
  ipcMain.on("lume:tela-grande", (e, programa: unknown) => { if (deLa(e) && typeof programa === "string" && programa.length < 200_000) acoes.telaGrande?.(programa); });
  ipcMain.on("lume:salvar-tela", (e, programa: unknown) => { if (deLa(e) && typeof programa === "string" && programa.length < 200_000) acoes.salvarTela?.(programa); });
  ipcMain.on("lume:digitar", (e, texto: unknown) => {
    if (!deLa(e)) return;
    // Mandou: a camada volta a não ter foco (o pedido age no programa dele, que o main traz de volta).
    soltarFoco();
    if (typeof texto === "string" && texto.trim()) acoes.digitar(texto.trim().slice(0, 4000));
  });
}
