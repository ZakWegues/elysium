import { app, BrowserWindow, nativeTheme, screen, shell, type WebContents } from "electron";
import * as path from "node:path";
import { ajustarAoVivo, desligarAoVivo, ligarAoVivo } from "../services/telaAoVivo";
import { msDoCursor } from "../services/lume/regras";
import { getConfig } from "./config";

/**
 * A janela do Lume (24/12): a tela do PC ao vivo com a mira, a conversa, os passos e Parar. Enquanto
 * ele trabalha no mesmo monitor, ela sai da frente e fica só a cápsula; no fim, volta.
 */
let janela: BrowserWindow | null = null, guardada = false, aoFechar: (() => void) | null = null;
export function quandoFecharAJanela(f: () => void): void { aoFechar = f; }
const viva = (): boolean => !!janela && !janela.isDestroyed();

export const ehDaJanela = (w: WebContents): boolean => viva() && janela!.webContents === w;
export function enviarAJanela(canal: string, ...args: unknown[]): void { if (viva()) { try { janela!.webContents.send(canal, ...args); } catch { /* fechando */ } } }

/** Só o estilo Básico tem versão clara. */
export function aparenciaDoLume(): { tema: string; claro: boolean; design: string; movimento: string; cor: string; ms: number } {
  const c = getConfig();
  return { tema: c.theme, claro: c.theme.startsWith("basico") && (c.temaModo === "claro" || (c.temaModo !== "escuro" && !nativeTheme.shouldUseDarkColors)), design: c.lumeDesign, movimento: c.movimento ?? "", cor: c.lumeCor, ms: msDoCursor(c.lumeVelocidade) };
}

function previa(ligar: boolean): void {
  if (!ligar) { desligarAoVivo("lume"); return; }
  ligarAoVivo("lume", (q) => enviarAJanela("lume:quadro", { jpeg: q.jpeg, cursor: q.cursor }));
  ajustarAoVivo({ largura: 1120, fps: 12 });
}

/** O ícone dele, num arquivo de verdade: o Windows não lê ícone de dentro do pacote do app. */
const icone = (): string => path.join(app.getAppPath().replace(/app\.asar$/, "app.asar.unpacked"), "build", "lume.ico");
const NO_WINDOWS = "com.zak.elysium.lume";
/** Um atalho próprio na área de trabalho, que abre só o Lume. */
export function porLumeNaAreaDeTrabalho(): boolean {
  try { return shell.writeShortcutLink(path.join(app.getPath("desktop"), "Lume.lnk"), { target: process.execPath, args: "--lume", icon: icone(), iconIndex: 0, appUserModelId: NO_WINDOWS, description: "Abre só o Lume" }); } catch { return false; }
}

export function abrirJanelaDoLume(ensinadas = false): void {
  if (ensinadas && viva()) enviarAJanela("lume:tarefas");
  if (viva()) { guardada = false; if (janela!.isMinimized()) janela!.restore(); janela!.show(); janela!.focus(); return; }
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  janela = new BrowserWindow({
    width: Math.min(1160, wa.width - 40), height: Math.min(700, wa.height - 40), minWidth: 420, minHeight: 420, show: false, title: "Lume", icon: icone(),
    backgroundColor: "#0a0f2a", titleBarStyle: "hidden", titleBarOverlay: { color: "#00000000", symbolColor: aparenciaDoLume().claro ? "#2a2150" : "#e8ebff", height: 44 },
    webPreferences: { preload: path.join(__dirname, "../renderer/preload-lume.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: !app.isPackaged },
  });
  janela.setMenu(null);
  // Na barra de tarefas ele fica separado do ELYSIUM, com o ícone dele.
  janela.setAppDetails({ appId: NO_WINDOWS, appIconPath: icone(), relaunchCommand: `"${process.execPath}" --lume`, relaunchDisplayName: "Lume" });
  janela.setContentProtection(true); // não aparece na própria prévia nem na foto que vai para o cérebro
  janela.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  janela.webContents.on("will-navigate", (e) => e.preventDefault());
  void janela.loadFile(path.join(__dirname, "../renderer/lume-janela.html"));
  janela.webContents.on("did-finish-load", () => { enviarAJanela("lume:tema", aparenciaDoLume()); if (ensinadas) enviarAJanela("lume:tarefas"); });
  janela.once("ready-to-show", () => janela?.show());
  janela.on("show", () => previa(true));
  for (const e of ["hide", "minimize"] as const) janela.on(e as "hide", () => previa(false));
  janela.on("restore", () => previa(true));
  janela.on("closed", () => { janela = null; guardada = false; previa(false); aoFechar?.(); });
}

/** Começou uma tarefa: sai da frente, se está no monitor em que ele vai mexer. */
export function recolherJanela(): void {
  if (!viva() || !janela!.isVisible() || janela!.isMinimized()) return;
  if (screen.getDisplayMatching(janela!.getBounds()).id !== screen.getPrimaryDisplay().id) return;
  guardada = true;
  janela!.hide();
}
export function devolverJanela(): void {
  if (!guardada) return;
  guardada = false;
  if (viva()) janela!.showInactive();
}
