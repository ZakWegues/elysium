import { app, BrowserWindow, desktopCapturer, ipcMain, screen, session } from "electron";
import path from "node:path";

/**
 * 14/12 — a tela ao vivo do trackpad. O dono reclamou: atraso grande, a prévia atualizava devagar
 * (`desktopCapturer.getSources` a cada 1,2 s, ~0,8 quadro/s; cada chamada leva ~350 ms) e o mouse
 * não aparecia (o thumbnail não traz o cursor).
 *
 * Agora, só enquanto o trackpad está aberto (`{type:"aoVivo", ligado:true}` no WebSocket), uma
 * janela oculta captura a tela por vídeo (getDisplayMedia: traz o cursor, ~6–9 ms por quadro) e
 * manda JPEG ~960 px a ~12 quadros/s. Cada quadro vai com a posição do cursor (normalizada 0–1)
 * para o celular desenhar o mouse por cima e prever o movimento sem esperar o quadro.
 * Sem ninguém assistindo, a janela fecha (nada de captura parada gastando).
 */

export type QuadroAoVivo = { jpeg: Buffer; w: number; h: number; cursor: { x: number; y: number } };
type Assinante = (q: QuadroAoVivo) => void;

const assinantes = new Map<string, Assinante>();
let janela: BrowserWindow | null = null;
let registrado = false;

/** Cursor em 0–1 dentro da tela principal (o que a captura mostra). Pura com os números dados. */
export function cursorNormalizado(p: { x: number; y: number }, b: { x: number; y: number; width: number; height: number }): { x: number; y: number } {
  const lim = (n: number) => Math.min(1, Math.max(0, Math.round(n * 10_000) / 10_000));
  return { x: lim((p.x - b.x) / b.width), y: lim((p.y - b.y) / b.height) };
}

export function cursorAgora(): { x: number; y: number } {
  return cursorNormalizado(screen.getCursorScreenPoint(), screen.getPrimaryDisplay().bounds);
}

/** A tela principal em pixels de verdade (o celular converte o movimento do dedo para prever o cursor). */
export function telaEmPx(): { w: number; h: number } {
  const d = screen.getPrimaryDisplay();
  return { w: Math.round(d.bounds.width * d.scaleFactor), h: Math.round(d.bounds.height * d.scaleFactor) };
}

function registrar(): void {
  if (registrado) return;
  registrado = true;
  ipcMain.on("aoVivo:quadro", (e, jpeg: ArrayBuffer, w: number, h: number) => {
    if (!janela || e.sender !== janela.webContents) return;
    const q: QuadroAoVivo = { jpeg: Buffer.from(jpeg), w, h, cursor: cursorAgora() };
    for (const f of assinantes.values()) { try { f(q); } catch { /* um assinante ruim não para os outros */ } }
  });
  ipcMain.on("aoVivo:erro", (e, msg: string) => {
    if (janela && e.sender === janela.webContents) console.warn("[aoVivo] captura falhou:", String(msg).slice(0, 200));
  });
  // A captura só é liberada para a janela do ao vivo (as outras recebem "não").
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    const daJanela = !!janela && req.frame?.url?.includes("aovivo.html");
    if (!daJanela) { cb({}); return; }
    void desktopCapturer.getSources({ types: ["screen"] }).then((fontes) => {
      const principal = fontes.find((f) => f.display_id === String(screen.getPrimaryDisplay().id)) ?? fontes[0];
      cb(principal ? { video: principal } : {});
    }).catch(() => cb({}));
  });
}

function abrirJanela(): void {
  if (janela) return;
  registrar();
  janela = new BrowserWindow({
    show: false, skipTaskbar: true, focusable: false, width: 200, height: 120,
    webPreferences: {
      preload: path.join(__dirname, "../renderer/preload-aovivo.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false,
      devTools: !app.isPackaged,
    },
  });
  janela.on("closed", () => { janela = null; });
  janela.webContents.on("render-process-gone", () => { janela = null; if (assinantes.size) abrirJanela(); });
  void janela.loadFile(path.join(__dirname, "../renderer/aovivo.html"));
  console.log("[aoVivo] ligado");
}

function fecharJanela(): void {
  if (!janela) return;
  const j = janela;
  janela = null;
  if (!j.isDestroyed()) j.destroy();
  console.log("[aoVivo] desligado");
}

/** Liga (ou troca) o ao vivo de uma conexão. */
export function ligarAoVivo(id: string, aoQuadro: Assinante): void {
  assinantes.set(id, aoQuadro);
  abrirJanela();
}

export function desligarAoVivo(id: string): void {
  assinantes.delete(id);
  if (!assinantes.size) fecharJanela();
}

/** Ajusta a captura (a rede ruim pede menos: o celular manda pelo tempo de ida e volta). */
export function ajustarAoVivo(a: { largura?: number; fps?: number; qualidade?: number }): void {
  const limpo = {
    ...(a.largura ? { largura: Math.min(1280, Math.max(480, Math.round(a.largura))) } : {}),
    ...(a.fps ? { fps: Math.min(20, Math.max(2, Math.round(a.fps))) } : {}),
    ...(a.qualidade ? { qualidade: Math.min(0.85, Math.max(0.3, a.qualidade)) } : {}),
  };
  janela?.webContents.send("aoVivo:ajuste", limpo);
}
