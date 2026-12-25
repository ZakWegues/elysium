import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { shell } from "electron";
import type { Abrir, Jogo } from "./lojas";

/**
 * Abrir um jogo (25/12), só por pedido dele. Vai sempre pela porta da loja, como o atalho da área de
 * trabalho: quem liga a antitrapaça e o jogo é a loja, não o ELYSIUM.
 */

const PORTA = /^(steam:\/\/rungameid\/\d+|com\.epicgames\.launcher:\/\/apps\/[\w.%-]+\?action=launch&silent=true)$/;

/** O jeito de abrir é um dos conhecidos? Pura. */
export function podeAbrir(a: Abrir | null): a is Abrir {
  if (!a) return false;
  return "url" in a ? PORTA.test(a.url) : path.win32.isAbsolute(a.exe) && /\.exe$/i.test(a.exe);
}

export interface Portas { url(u: string): Promise<unknown>; exe(arq: string, args: string[]): Promise<unknown>; existe(arq: string): boolean; pasta(p: string): Promise<unknown> }
const deVerdade: Portas = {
  url: (u) => shell.openExternal(u),
  exe: async (arq, args) => {
    if (!args.length) { const erro = await shell.openPath(arq); if (erro) throw new Error("O Windows não abriu o jogo."); return; }
    await new Promise<void>((ok, falhou) => {
      const p = spawn(arq, args, { cwd: path.dirname(arq), detached: true, stdio: "ignore" });
      p.once("error", () => falhou(new Error("O Windows não abriu o jogo."))); p.once("spawn", () => { p.unref(); ok(); });
    });
  },
  existe: (arq) => fs.existsSync(arq),
  pasta: async (p) => { if (await shell.openPath(p)) throw new Error("O Windows não abriu a pasta."); },
};

/** Abre no Explorador a pasta do jogo deste id. Só pasta de verdade: um arquivo no lugar dela seria executado. */
export async function abrirPastaDoJogo(id: string, lista: readonly Jogo[], portas: Portas = deVerdade, ehPasta = (p: string): boolean => { try { return fs.statSync(p).isDirectory(); } catch { return false; } }): Promise<Jogo> {
  const j = lista.find((x) => x.id === id);
  if (!j) throw new Error("Esse jogo não está na sua lista.");
  if (!path.win32.isAbsolute(j.pasta) || !ehPasta(j.pasta)) throw new Error("A pasta do jogo não está mais aí.");
  await portas.pasta(j.pasta);
  return j;
}

/** Abre o jogo deste id. O que não está na lista não abre, venha o pedido de onde vier. */
export async function abrirJogo(id: string, lista: readonly Jogo[], portas: Portas = deVerdade): Promise<Jogo> {
  const j = lista.find((x) => x.id === id);
  if (!j) throw new Error("Esse jogo não está na sua lista.");
  const a = j.abrir;
  if (!podeAbrir(a)) throw new Error("Não sei abrir esse jogo por aqui.");
  if ("url" in a) await portas.url(a.url);
  else {
    if (!portas.existe(a.exe)) throw new Error("O jogo não está mais nessa pasta.");
    await portas.exe(a.exe, a.args ?? []);
  }
  return j;
}
