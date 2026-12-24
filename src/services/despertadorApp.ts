import { app } from "electron";
import { spawn } from "node:child_process";
import * as net from "node:net";
import { copiaDeBuild } from "../main/autoLaunch";
import { PORTA_DESPERTADOR } from "../despertador/regras";

/**
 * O lado do app do despertador (29/11): deixar ele de pé e subir com o Windows. 08/12: ele não
 * reabre mais o app sozinho (o dono fechava para jogar e o app voltava), então não há marca de
 * "saiu" nem pausa de atualização para avisar.
 */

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
  // A cópia que o empacotador deixa em release/win-unpacked também não: ela tomava o lugar da instalada.
  if (!app.isPackaged || copiaDeBuild()) return;
  try {
    app.setLoginItemSettings({ openAtLogin: true, path: process.execPath, args: ["--despertador"], name: "ELYSIUM Despertador" });
  } catch (e) { console.warn("[despertador] início com o Windows:", e instanceof Error ? e.message : e); }
  if (await despertadorDePe()) return;
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  spawn(process.execPath, ["--despertador"], { detached: true, stdio: "ignore", windowsHide: true, env }).unref();
  console.log("[despertador] de pé");
}
