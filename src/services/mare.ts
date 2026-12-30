import { shell } from "electron";
import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { controlarJanela, listarJanelas } from "../actions/janelas";

/**
 * 30/12 — o Maré (outro programa do dono) pela aba PC do celular: ver se está aberto, abrir e
 * fechar aqui, e o endereço do site dele. Quem deixa entrar no site é o próprio Maré, pelo
 * pareamento dele; daqui só sai o endereço. O botão só aparece com o Maré instalado neste PC.
 */
export interface EstadoDoMare { instalado: boolean; aberto: boolean; /** O endereço para abrir no celular; `null` = o Maré ainda não tem um. */ url: string | null }

const programa = (): string => path.join(process.env["LOCALAPPDATA"] ?? "", "Programs", "mare", "Maré.exe");
const daCasa = (...p: string[]): string => path.join(os.homedir(), ".mare", ...p);

/** Só https e sem usuário no endereço: ele vai ser aberto no navegador do celular. Pura. */
export function enderecoDoMare(texto: string): string | null {
  try {
    const bruto = (JSON.parse(texto) as { url?: unknown } | null)?.url;
    if (typeof bruto !== "string") return null;
    const u = new URL(bruto);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

/** A porta em que o Maré disse atender. Pura. */
export function portaDoMare(texto: string): number | null {
  try {
    const p = (JSON.parse(texto) as { port?: unknown } | null)?.port;
    return typeof p === "number" && Number.isInteger(p) && p > 0 && p < 65536 ? p : null;
  } catch { return null; }
}

const ler = (arquivo: string): Promise<string> => fs.promises.readFile(arquivo, "utf8").catch(() => "");

/** O arquivo da porta sobra quando o Maré cai: só conta como aberto se alguém atende nela. */
function atende(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect({ host: "127.0.0.1", port, timeout: 1500 });
    const fim = (sim: boolean): void => { s.destroy(); resolve(sim); };
    s.on("connect", () => fim(true)); s.on("timeout", () => fim(false)); s.on("error", () => fim(false));
  });
}

export async function estadoDoMare(): Promise<EstadoDoMare> {
  if (!fs.existsSync(programa())) return { instalado: false, aberto: false, url: null };
  const [estado, celular] = await Promise.all([ler(daCasa("userdata", "server-runtime.json")), ler(daCasa("celular.json"))]);
  const porta = portaDoMare(estado);
  return { instalado: true, aberto: porta !== null && await atende(porta), url: enderecoDoMare(celular) };
}

/** Abre e já responde; o celular pergunta o estado até ele atender. */
export async function abrirMare(): Promise<EstadoDoMare> {
  const e = await estadoDoMare();
  if (!e.instalado) throw new Error("o Maré não está instalado neste PC");
  if (!e.aberto) {
    const erro = await shell.openPath(programa());
    if (erro) throw new Error(erro);
  }
  return e;
}

/** O X da janela, sem matar o processo: o Maré guarda o que está fazendo e sai sozinho. */
export async function fecharMare(): Promise<EstadoDoMare> {
  const janelas = (await listarJanelas()).filter((j) => /^mar[eé]$/i.test(j.processo));
  if (!janelas.length) throw new Error("não achei a janela do Maré");
  for (const j of janelas) await controlarJanela(j.hwnd, "fechar");
  return estadoDoMare();
}
