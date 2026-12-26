import { app, safeStorage } from "electron";
import * as fs from "node:fs";
import * as path from "node:path";
import type { Registro } from "../services/lume/historico";

/** As últimas tarefas do Lume (25/12), com a foto do fim: um arquivo cifrado, só neste PC. */
const arquivo = (): string => path.join(app.getPath("userData"), "lume-historico.bin");
let guardadas: Registro[] | null = null;

export function lerHistorico(): Registro[] {
  if (!guardadas) { try { const l: unknown = JSON.parse(safeStorage.decryptString(fs.readFileSync(arquivo()))); guardadas = Array.isArray(l) ? l as Registro[] : []; } catch { guardadas = []; } }
  return guardadas;
}
export function gravarHistorico(l: Registro[]): void {
  guardadas = l;
  if (!l.length) { fs.rmSync(arquivo(), { force: true }); return; }
  // Sem cifra não vai para o disco: fica só enquanto o app está aberto.
  if (!safeStorage.isEncryptionAvailable()) return;
  fs.writeFileSync(`${arquivo()}.novo`, safeStorage.encryptString(JSON.stringify(l))); fs.renameSync(`${arquivo()}.novo`, arquivo());
}
