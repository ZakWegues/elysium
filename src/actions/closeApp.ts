import { nomeDeProcessoValido, rodarPs } from "./ps";

// Maps common app names to their process names
const PROCESS_MAP: Record<string, string[]> = {
  chrome:         ["chrome"],
  discord:        ["Discord"],
  spotify:        ["Spotify"],
  steam:          ["steam"],
  "vs code":      ["Code"],
  vscode:         ["Code"],
  notepad:        ["notepad"],
  "bloco de notas": ["notepad"],
  vlc:            ["vlc"],
  obs:            ["obs64", "obs32", "obs"],
  roblox:         ["RobloxPlayerBeta", "RobloxPlayer"],
  whatsapp:       ["WhatsApp"],
  telegram:       ["Telegram"],
  edge:           ["msedge"],
  firefox:        ["firefox"],
  "google chrome": ["chrome"],
  bluestacks:     ["HD-Player"],
  epic:           ["EpicGamesLauncher"],
  "epic games":   ["EpicGamesLauncher"],
  notion:         ["Notion"],
  figma:          ["Figma"],
  slack:          ["slack"],
  zoom:           ["Zoom"],
  postman:        ["Postman"],
  "visual studio code": ["Code"],
  claude:         ["claude"],
  calculadora:    ["CalculatorApp", "calc"],
  calculator:     ["CalculatorApp", "calc"],
  "explorador de arquivos": ["explorer"],
};

/** Segurança (23.2): processos do sistema que nunca são mortos por nome (o Windows cai junto). */
const PROTEGIDOS = new Set(["explorer", "csrss", "winlogon", "wininit", "lsass", "services", "smss", "svchost", "dwm", "system", "registry", "fontdrvhost", "elysium", "electron"]);
const livre = (nomes: string[]) => nomes.filter(n => !PROTEGIDOS.has(n.toLowerCase().replace(/\.exe$/, "")));

export function deriveProcessNames(appName: string): string[] {
  const key = appName.toLowerCase().trim();
  if (PROCESS_MAP[key]) return livre(PROCESS_MAP[key]);
  // Parcial só com 3+ letras: "o" casava com "discord" e matava o programa errado.
  if (key.length >= 3) for (const [k, v] of Object.entries(PROCESS_MAP)) {
    if (k.includes(key) || key.includes(k)) return livre(v);
  }
  if (!livre([key, key.replace(/\s+/g, "")]).length) return [];
  // Fallback: try appName directly and appName without spaces
  return [appName, appName.replace(/\s+/g, "")];
}

/**
 * "se o X estiver aberto, fecha" (fase 18): confere na lista de processos antes. Não aberto =
 * não faz nada e diz isso — antes o modelo fechava sem olhar ou olhava e não fechava.
 */
export async function closeAppIfOpen(appName: string, abertos: { name: string }[]): Promise<string> {
  const nomes = deriveProcessNames(appName).map(n => n.toLowerCase());
  const aberto = abertos.some(a => nomes.includes(a.name.toLowerCase()));
  if (!aberto) return `${appName} não está aberto — nada para fechar.`;
  return closeApp(appName);
}

export async function closeApp(appName: string): Promise<string> {
  // Bloco 198: os nomes vão em $env:NX_NOMES (separados por "|"), nunca no texto do script —
  // o escape antigo (`''`) deixava passar as aspas curvas ‘ ’, que o PowerShell também aceita.
  const names = deriveProcessNames(appName).filter(nomeDeProcessoValido);
  if (!names.length) return `Não reconheci "${appName}" como programa.`;
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    "$nomes = $env:NX_NOMES -split '\\|'",
    FECHA_E_CONFERE,
  ].join("\n");
  return falaDoFechar(await rodarPs(script, { NX_NOMES: names.join("|") }, { timeoutMs: 15_000 }), appName);
}

/** Fecha e olha de novo: antes "X fechado." saía mesmo com X nem aberto, ou sem licença para fechar. */
const FECHA_E_CONFERE = [
  "if (-not (Get-Process -Name $nomes)) { 'nada'; exit 0 }",
  "Stop-Process -Name $nomes -Force",
  "foreach ($i in 1..10) { if (-not (Get-Process -Name $nomes)) { 'fechou'; exit 0 }; Start-Sleep -Milliseconds 200 }",
  "'aberto'",
].join("\n");

/** Pura. */
export function falaDoFechar(r: { codigo: number | null; saida: string }, nome: string): string {
  if (/fechou/.test(r.saida)) return `${nome} fechado.`;
  if (/nada/.test(r.saida)) return `${nome} não está aberto, nada para fechar.`;
  return `Não consegui fechar ${nome}.`;
}

/**
 * 09/12: fecha pelo nome do processo — a lista de instalados do celular cruza o executável com os
 * abertos e manda o nome dele. Os protegidos (explorer, csrss…) e o próprio ELYSIUM ficam.
 */
export async function fecharProcesso(processo: string, rotulo = processo): Promise<string> {
  const nome = processo.replace(/\.exe$/i, "").trim();
  if (!nomeDeProcessoValido(nome) || !livre([nome]).length) return `Não fecho "${rotulo}".`;
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    "$nomes = $env:NX_NOMES",
    FECHA_E_CONFERE,
  ].join("\n");
  return falaDoFechar(await rodarPs(script, { NX_NOMES: nome }, { timeoutMs: 15_000 }), rotulo);
}
