import { app } from "electron";
import * as fs from "node:fs";
import * as path from "node:path";
import { spawn } from "node:child_process";
import { rodarPs } from "./ps";

/**
 * 09/12 — os programas INSTALADOS de verdade (o dono: "aparece BlueStacks e Câmera, que nem tenho
 * mais"). A lista da aba PC vinha do catálogo fixo `config/apps.json`, que é o vocabulário dos
 * comandos de voz e não sabe o que existe na máquina. Aqui: o que o Menu Iniciar mostra
 * (`Get-StartApps`, inclusive os apps da Loja), sem desinstaladores e atalhos de ajuda.
 * O catálogo continua para a voz ("abre o spotify").
 */

export interface AppInstalado {
  /** O nome que o Menu Iniciar mostra. */
  nome: string;
  /** O AppUserModelID: abre por `shell:AppsFolder\<appId>`. */
  appId: string;
  /** Executável sem `.exe`, quando o appId aponta para um (cruza com os abertos e fecha). */
  exe?: string;
}

/** Atalhos que não são programas: desinstalar, leia-me, ajuda, site, licença… */
const NAO_E_PROGRAMA = /uninstall|desinstal|\bremove\b|remover|leia-?me|readme|\bhelp\b|ajuda|manual|documenta|website|site da web|\bsite\b|release notes|notas de vers|licen[cs]|changelog|what'?s new|novidades|\bfaq\b|support|suporte|tutorial/i;
const NAO_E_PROGRAMA_ID = /^https?:|\.(url|txt|pdf|chm|html?|md|rtf|ini|log|msc)$/i;

/** O executável escondido no appId ("{GUID}\Steam\steam.exe" → "steam"). Pura. */
export function exeDoAppId(appId: string): string | undefined {
  const m = /([^\\/]+)\.exe$/i.exec(appId.trim());
  return m ? m[1] : undefined;
}

/** O que o `Get-StartApps` devolve, limpo: sem lixo, sem repetidos, em ordem alfabética. Pura. */
export function filtrarInstalados(brutos: { Name?: unknown; AppID?: unknown }[]): AppInstalado[] {
  const vistos = new Set<string>();
  const out: AppInstalado[] = [];
  for (const b of brutos) {
    const nome = typeof b?.Name === "string" ? b.Name.trim() : "";
    const appId = typeof b?.AppID === "string" ? b.AppID.trim() : "";
    if (!nome || !appId || nome.length > 80) continue;
    if (NAO_E_PROGRAMA.test(nome) || NAO_E_PROGRAMA_ID.test(appId)) continue;
    const chave = nome.toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const exe = exeDoAppId(appId);
    out.push(exe ? { nome, appId, exe } : { nome, appId });
  }
  return out.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

const SCRIPT = `
try { ConvertTo-Json -Compress -InputObject @(Get-StartApps | Select-Object Name, AppID) } catch { "[]" }
`;

let cache: { lista: AppInstalado[]; em: number } | null = null;
const UMA_HORA = 60 * 60_000;

/** Lista com cache de 1 h (`forcar` relê, que é o "puxar para atualizar" do celular). */
export async function appsInstalados(forcar = false): Promise<AppInstalado[]> {
  if (!forcar && cache) {
    // Velha: serve agora e se atualiza por trás, para ninguém esperar o PowerShell.
    if (Date.now() - cache.em >= UMA_HORA) { cache.em = Date.now(); void appsInstalados(true); }
    return cache.lista;
  }
  const r = await rodarPs(SCRIPT, {}, { timeoutMs: 20_000 });
  try {
    const brutos = JSON.parse(r.saida || "[]");
    const lista = filtrarInstalados(Array.isArray(brutos) ? brutos : []);
    if (lista.length) cache = { lista, em: Date.now() };
    return lista.length ? lista : cache?.lista ?? [];
  } catch {
    return cache?.lista ?? [];
  }
}

/**
 * Abre pelo appId — só se ele está na lista de instalados (o appId vem do celular: nada de
 * caminho arbitrário). O `explorer.exe shell:AppsFolder\…` é o mesmo que clicar no Menu Iniciar.
 */
export async function abrirInstalado(appId: string): Promise<string> {
  const lista = await appsInstalados();
  const achado = lista.find((a) => a.appId === appId);
  if (!achado) throw new Error("esse programa não está na lista de instalados");
  const p = spawn("explorer.exe", [`shell:AppsFolder\\${achado.appId}`], { detached: true, stdio: "ignore", windowsHide: true });
  p.on("error", () => { /* o explorer não abriu: o celular vê pelo "abertos" */ });
  p.unref();
  return `Abrindo ${achado.nome}.`;
}

/** As pastas conhecidas que o Windows põe no começo do appId dos programas comuns. */
const PASTAS: Record<string, () => string | undefined> = {
  "{6D809377-6AF0-444B-8957-A3773F02200E}": () => process.env.ProgramW6432 ?? process.env.ProgramFiles,
  "{905E63B6-C1BF-494E-B29C-65B732D3D21A}": () => process.env.ProgramFiles,
  "{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}": () => process.env["ProgramFiles(x86)"],
  "{F38BF404-1D43-42F2-9305-67DE0B28FC23}": () => process.env.SystemRoot,
  "{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}": () => process.env.SystemRoot && path.join(process.env.SystemRoot, "System32"),
  "{D65231B0-B2F1-4857-A4CE-A8E7C6EA7D27}": () => process.env.SystemRoot && path.join(process.env.SystemRoot, "SysWOW64"),
  "{F1B32785-6FBA-4FCF-9D55-7B8E7F157091}": () => process.env.LOCALAPPDATA,
  "{3EB685DB-65F9-4CF6-A03A-E3EF65729F3D}": () => process.env.APPDATA,
};

/** O caminho do executável pelo appId, quando dá ("{GUID}\pasta\x.exe" ou caminho absoluto). Pura (lê o ambiente). */
export function caminhoDoAppId(appId: string): string | null {
  if (!/\.exe$/i.test(appId)) return null;
  const m = /^(\{[0-9A-F-]{36}\})\\(.+)$/i.exec(appId);
  if (m) {
    const base = PASTAS[m[1].toUpperCase()]?.();
    return base ? path.join(base, m[2]) : null;
  }
  return /^[a-z]:\\/i.test(appId) ? appId : null;
}

const icones = new Map<string, string | null>();

/**
 * O ícone (PNG 32 px em base64) de um programa instalado, sob demanda e em cache na memória.
 * Só para os que têm executável conhecido; os da Loja e os sem caminho ficam com a inicial no celular.
 */
export async function iconeDoApp(appId: string): Promise<string | null> {
  if (icones.has(appId)) return icones.get(appId) ?? null;
  const lista = await appsInstalados();
  if (!lista.some((a) => a.appId === appId)) return null;
  let png: string | null = null;
  const caminho = caminhoDoAppId(appId);
  if (caminho && fs.existsSync(caminho)) {
    try {
      const img = await app.getFileIcon(caminho, { size: "normal" });
      png = img.isEmpty() ? null : img.toPNG().toString("base64");
    } catch { png = null; }
  }
  icones.set(appId, png);
  return png;
}
