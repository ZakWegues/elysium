import * as fs from "fs";
import * as path from "path";
import { blocoDoApp, resumoDasReleases, type Release } from "./manualDoApp";

/**
 * 13/12 noite: o lado com efeito do manual (`manualDoApp.ts` é puro). Junta, para o prompt:
 * - o histórico de versões, das releases públicas do GitHub (celular e PC), guardado em disco e
 *   renovado no máximo a cada 6 h — cada versão publicada entra sozinha;
 * - o estado de agora: a versão do PC e o que o celular contou no último pedido (`estadoApp`).
 */

const REPOS = { celular: "ZakWegues/elysium-m", pc: "ZakWegues/elysium" } as const;
const VALIDADE_MS = 6 * 3_600_000;

let historico = "";
let buscadoEm = 0;
let buscando = false;
let estadoDoCelular = "";

function electronApp(): { getVersion(): string; getPath(n: string): string } | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const e = require("electron") as { app?: { getVersion(): string; getPath(n: string): string } };
    return e.app ?? null;
  } catch { return null; }
}

function arquivo(): string | null {
  const a = electronApp();
  return a ? path.join(a.getPath("userData"), "historico-do-app.json") : null;
}

function lerDoDisco(): void {
  const f = arquivo();
  if (!f) return;
  try {
    const j = JSON.parse(fs.readFileSync(f, "utf8")) as { texto?: string; em?: number };
    if (typeof j.texto === "string") { historico = j.texto; buscadoEm = Number(j.em) || 0; }
  } catch { /* primeira vez */ }
}

async function releases(repo: string): Promise<Release[]> {
  const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "ELYSIUM" },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return (await r.json()) as Release[];
}

/** Renova em segundo plano (no máximo a cada 6 h). Falhou: fica o que estava no disco. */
export function renovarHistorico(agora = Date.now()): void {
  if (!historico && !buscadoEm) lerDoDisco();
  if (buscando || agora - buscadoEm < VALIDADE_MS) return;
  buscando = true;
  void Promise.all([releases(REPOS.celular), releases(REPOS.pc)])
    .then(([cel, pc]) => {
      const texto = resumoDasReleases(cel, pc);
      if (!texto) return;
      historico = texto;
      buscadoEm = Date.now();
      const f = arquivo();
      if (f) fs.writeFileSync(f, JSON.stringify({ texto, em: buscadoEm }), "utf8");
    })
    .catch((e) => { buscadoEm = agora - VALIDADE_MS + 15 * 60_000; console.warn("[app] histórico de versões:", e instanceof Error ? e.message : e); })
    .finally(() => { buscando = false; });
}

/** O celular conta, junto do pedido, a versão, o tema e o modo dele. Texto curto e limpo. */
export function registrarEstadoDoCelular(v: unknown): void {
  if (typeof v !== "string") return;
  estadoDoCelular = v.replace(/[\r\n[\]]+/g, " ").slice(0, 400).trim();
}

/** O bloco "o app" para o prompt; vazio quando a pergunta não é sobre o app. */
export function blocoDoAppAgora(texto: string): string {
  renovarHistorico();
  const versaoPc = electronApp()?.getVersion();
  const estado = [
    estadoDoCelular ? `Celular: ${estadoDoCelular}` : "",
    versaoPc ? `PC: ELYSIUM ${versaoPc}, ligado (é ele que está respondendo agora).` : "",
  ].filter(Boolean).join(" ");
  return blocoDoApp(texto, estado, historico);
}
