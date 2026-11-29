import { app } from "electron";
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import { MarcaDoApp, PORTA_DESPERTADOR } from "../despertador/regras";

/**
 * O lado do app do despertador (29/11): deixar ele de pé, subir com o Windows e avisar quando o
 * dono saiu de propósito ou quando uma atualização vai fechar o app (para ele não reabrir no meio).
 */

function arquivo(): string { return path.join(app.getPath("userData"), "despertador.json"); }

function marcar(m: MarcaDoApp): void {
  try { fs.writeFileSync(arquivo(), JSON.stringify(m)); } catch { /* sem a marca, o pior é reabrir uma vez */ }
}

/** O app abriu: o despertador volta a vigiar. */
export function appAbriu(): void { marcar({ saiu: false }); }
/** O dono saiu pelo "Sair": não reabre sozinho. */
export function donoSaiu(): void {
  // Saída para instalar atualização (pausa valendo) não é "o dono saiu".
  try { if (((JSON.parse(fs.readFileSync(arquivo(), "utf8")) as MarcaDoApp).pausaAte ?? 0) > Date.now()) return; } catch { /* sem marca */ }
  marcar({ saiu: true });
}
/** Uma atualização vai fechar o app: não reabre por 15 min (o instalador abre a versão nova). */
export function pausarDespertador(ms = 15 * 60_000): void { marcar({ saiu: false, pausaAte: Date.now() + ms }); }

function despertadorDePe(): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect({ host: "127.0.0.1", port: PORTA_DESPERTADOR });
    const fim = (v: boolean) => { s.destroy(); resolve(v); };
    s.setTimeout(2000, () => fim(false));
    s.once("connect", () => fim(true));
    s.once("error", () => fim(false));
  });
}

/** Sobe o despertador se ele não estiver de pé, e o registra para subir com o Windows. */
export async function garantirDespertador(): Promise<void> {
  // Em desenvolvimento, o `electron.exe` não é o ELYSIUM: nada de despertador nem de entrada no login.
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({ openAtLogin: true, path: process.execPath, args: ["--despertador"], name: "ELYSIUM Despertador" });
  } catch (e) { console.warn("[despertador] início com o Windows:", e instanceof Error ? e.message : e); }
  if (await despertadorDePe()) return;
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  spawn(process.execPath, ["--despertador"], { detached: true, stdio: "ignore", windowsHide: true, env }).unref();
  console.log("[despertador] de pé");
}
