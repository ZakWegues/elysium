import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import Store from "electron-store";

/**
 * Os jogos instalados neste PC (25/12), lendo só os arquivos que as lojas deixam no disco. Nada aqui
 * abre jogo, processo ou programa de loja: com antitrapaça, até olhar o processo do jogo é má ideia.
 *
 * O caro é procurar o executável dentro da pasta (milhares de arquivos): acontece por trás, sem segurar
 * a lista, fica guardado e só se repete quando a versão do jogo muda.
 */

export type Loja = "steam" | "epic" | "xbox" | "riot" | "pasta";
export type Abrir = { url: string } | { exe: string; args?: string[] };
export interface Jogo {
  id: string;
  nome: string;
  loja: Loja;
  pasta: string;
  /** Nomes de processo, sem ".exe" e em minúsculas: é por eles que se sabe que o jogo está aberto. */
  processos: string[];
  /** O executável principal (para o ícone e para abrir o que não tem loja). */
  exe: string | null;
  bytes: number | null;
  ultimoUso: number | null;
  abrir: Abrir | null;
}
export interface Raizes { steam: string | null; epic: string; riot: string; xbox: string[] }
export interface Exe { arq: string; bytes: number; unity: boolean }
interface Varrida { chave: string; em: number; exes: Exe[]; bytes?: number; /** Nada achado, ou parou no meio: não vale para sempre. */ incerta?: true }
export type Varreduras = Record<string, Varrida>;
/** Pasta que ainda falta procurar por dentro. */
export interface Falta { pasta: string; chave: string; solta: boolean }

// ── os arquivos das lojas ───────────────────────────────────────────────────────────

export interface Vdf { [k: string]: string | Vdf }
/** O formato de texto da Steam ("chave" "valor" e blocos com chaves). Pura. */
export function lerVdf(texto: string): Vdf {
  const raiz: Vdf = {}, pilha: Vdf[] = [raiz];
  let chave: string | null = null;
  for (const m of texto.matchAll(/"((?:\\.|[^"\\])*)"|([{}])/g)) {
    const topo = pilha[pilha.length - 1];
    if (m[2] === "{") { const novo: Vdf = {}; if (chave !== null) topo[chave] = novo; pilha.push(novo); chave = null; }
    else if (m[2] === "}") { if (pilha.length > 1) pilha.pop(); chave = null; }
    else {
      const t = m[1].replace(/\\(.)/g, "$1");
      if (chave === null) chave = t; else { topo[chave] = t; chave = null; }
    }
  }
  return raiz;
}
const bloco = (v: Vdf | undefined, k: string): Vdf => (v && typeof v[k] === "object" ? v[k] as Vdf : {});
const texto = (v: Vdf, k: string): string => (typeof v[k] === "string" ? v[k] as string : "");

/** As pastas de biblioteca do `libraryfolders.vdf`. Pura. */
export function bibliotecasDaSteam(vdf: string): string[] {
  return Object.values(bloco(lerVdf(vdf), "libraryfolders")).map((b) => (typeof b === "object" ? texto(b, "path") : "")).filter(Boolean);
}

/** Está na Steam, mas não é jogo: peças do Windows, Proton, SteamVR e o Wallpaper Engine. */
const NAO_E_JOGO_DA_STEAM = new Set(["228980", "431960", "250820", "1070560", "1391110", "1628350"]);
const NOME_DE_FERRAMENTA = /redistributable|\bproton\b|steam linux runtime|dedicated server|soundtrack|\bsdk\b|^steamvr\b/i;

export interface ManifestoSteam { appid: string; nome: string; pasta: string; versao: string; bytes: number | null; ultimoUso: number | null; jogo: boolean; pronto: boolean }
/** Um `appmanifest_*.acf`. Pura. */
export function lerManifestoSteam(acf: string): ManifestoSteam | null {
  const a = bloco(lerVdf(acf), "AppState"), appid = texto(a, "appid"), nome = texto(a, "name").trim(), pasta = texto(a, "installdir");
  // O nome da pasta entra num caminho: só um nome simples serve.
  if (!/^\d+$/.test(appid) || !nome || !pasta || /[\\/]|^\.+$/.test(pasta)) return null;
  return {
    appid, nome, pasta, versao: texto(a, "buildid"),
    bytes: Number(texto(a, "SizeOnDisk")) || null,
    ultimoUso: Number(texto(a, "LastPlayed")) * 1000 || null,
    jogo: !NAO_E_JOGO_DA_STEAM.has(appid) && !NOME_DE_FERRAMENTA.test(nome),
    // 4 = instalado por inteiro; sem ele ainda está baixando.
    pronto: (Number(texto(a, "StateFlags")) & 4) !== 0,
  };
}

export interface ManifestoEpic { app: string; espaco: string; item: string; nome: string; pasta: string; exe: string; versao: string; bytes: number | null }
/** Um `.item` da Epic. Conteúdo extra (sem executável, ou de outro jogo) e instalação pela metade: null. Pura. */
export function lerManifestoEpic(json: string): ManifestoEpic | null {
  let j: Record<string, unknown> | null;
  try { j = JSON.parse(json.replace(/^\uFEFF/, "")) as Record<string, unknown> | null; } catch { return null; }
  if (!j) return null;
  const s = (k: string): string => (typeof j[k] === "string" ? (j[k] as string).trim() : "");
  const m = { app: s("AppName"), espaco: s("CatalogNamespace"), item: s("CatalogItemId"), nome: s("DisplayName"), pasta: s("InstallLocation"), exe: s("LaunchExecutable"), versao: s("AppVersionString"), bytes: Number(j["InstallSize"]) || null };
  const categorias = Array.isArray(j["AppCategories"]) ? j["AppCategories"] : [];
  if (!m.app || !m.nome || !m.pasta || !m.exe || j["bIsExecutable"] === false || j["bIsIncompleteInstall"] === true || !categorias.includes("games")) return null;
  return s("MainGameAppName") && s("MainGameAppName") !== m.app ? null : m;
}

/** O endereço que o próprio atalho da Epic usa. Pura. */
export const urlDaEpic = (m: Pick<ManifestoEpic, "app" | "espaco" | "item">): string =>
  `com.epicgames.launcher://apps/${m.espaco && m.item ? [m.espaco, m.item, m.app].map(encodeURIComponent).join("%3A") : encodeURIComponent(m.app)}?action=launch&silent=true`;

/** O `MicrosoftGame.config` de um jogo do Xbox no PC. Pura. */
export function lerJogoXbox(xml: string): { id: string; nome: string; exe: string; versao: string } | null {
  const tag = (t: string): string => new RegExp(`<${t}\\b[^>]*>`).exec(xml)?.[0] ?? "", attr = (t: string, a: string): string => new RegExp(`\\b${a}="([^"]*)"`).exec(t)?.[1] ?? "";
  const texto = (s: string): string => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[e]!);
  const id = attr(tag("Identity"), "Name"), exe = attr(tag("Executable"), "Name");
  return id && exe && !exe.includes("..") ? { id, nome: texto(attr(tag("ShellVisuals"), "DefaultDisplayName")), exe: texto(exe), versao: attr(tag("Identity"), "Version") } : null;
}

/** O `.GamingRoot` de cada disco diz em que pasta o Xbox instala ("RGBX", versão e o nome em UTF-16). Pura. */
export function pastaDoGamingRoot(b: Buffer): string | null {
  if (b.length < 10 || b.toString("latin1", 0, 4) !== "RGBX") return null;
  const nome = b.subarray(8).toString("utf16le").split("\0")[0].trim();
  return nome && !/\.\.|:/.test(nome) ? nome : null;
}

/** O processo é o da partida: o cliente do League fica aberto o dia inteiro sem ninguém jogar. */
const DA_RIOT = [
  { id: "valorant", nome: "VALORANT", pasta: "VALORANT/live", processos: ["valorant-win64-shipping"], exe: "VALORANT.exe" },
  { id: "league_of_legends", nome: "League of Legends", pasta: "League of Legends", processos: ["league of legends"], exe: "LeagueClient.exe" },
];

// ── o executável dentro da pasta ────────────────────────────────────────────────────

/** Instalador, relatório de erro e antitrapaça moram na pasta do jogo e não são o jogo. */
const NAO_E_O_JOGO = /unins|redist|crash_?(report|handler|pad|send|dump)|setup|install|dxweb|touchup|cleanup|helper|webview|cefprocess|handler|easyanticheat|battleye|beservice|start_protected_game|vconsole|benchmark/i;
/** Programa de uso geral que vem junto. Aberto por qualquer outra coisa, contaria tempo deste jogo. */
const DE_USO_GERAL = /^(javaw?|pythonw?|node|ffmpeg|ffprobe|dotnet|7z[ag]?|curl|git|cmd|powershell|adb)\.exe$/i;
const ABRIDOR = /launcher|bootstrap/i;
const PASTA_SEM_EXE = /^(engine|_commonredist|commonredist|redist|\.egstore|easyanticheat|battleye|paks|movies|streamingassets|locale|.*_data|jre.*|jdk.*|python.*)$/i;

/** Os executáveis do jogo, do maior para o menor. Anda em largura, com teto de itens e de tempo. */
export async function procurarExes(pasta: string, maxItens = 4000, prazoMs = 4000): Promise<{ exes: Exe[]; inteira: boolean }> {
  const exes: Exe[] = [], fila: [string, number][] = [[pasta, 0]], fim = performance.now() + prazoMs;
  let itens = 0, i = 0;
  for (; i < fila.length && itens < maxItens && performance.now() < fim; i++) {
    const [dir, nivel] = fila[i], l = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    itens += l.length;
    const pastas = new Set(l.filter((e) => e.isDirectory()).map((e) => e.name.toLowerCase()));
    for (const e of l) {
      if (e.isDirectory()) { if (nivel < 5 && !PASTA_SEM_EXE.test(e.name)) fila.push([path.join(dir, e.name), nivel + 1]); continue; }
      if (!/\.exe$/i.test(e.name) || NAO_E_O_JOGO.test(e.name) || DE_USO_GERAL.test(e.name)) continue;
      const arq = path.join(dir, e.name), s = await fs.stat(arq).catch(() => null);
      // Jogo de Unity: o executável é pequeno e tem a pasta "<nome>_Data" ao lado.
      if (s) exes.push({ arq, bytes: s.size, unity: pastas.has(`${e.name.slice(0, -4).toLowerCase()}_data`) });
    }
  }
  exes.sort((a, b) => Number(b.unity) - Number(a.unity) || b.bytes - a.bytes);
  // O abridor fica aberto sem o jogo: só vale se não houver mais nada.
  const semAbridor = exes.filter((e) => !ABRIDOR.test(path.basename(e.arq)));
  return { exes: (semAbridor.length ? semAbridor : exes).slice(0, 8), inteira: i >= fila.length };
}

/** A pasta passa de `minimo` bytes? Para de somar assim que passar. */
async function pesaMaisQue(pasta: string, minimo: number): Promise<number> {
  const fila = [pasta], fim = performance.now() + 4000;
  let soma = 0;
  for (let i = 0; i < fila.length && soma < minimo && performance.now() < fim; i++) {
    for (const e of await fs.readdir(fila[i], { withFileTypes: true }).catch(() => [])) {
      const arq = path.join(fila[i], e.name);
      if (e.isDirectory()) fila.push(arq); else soma += (await fs.stat(arq).catch(() => null))?.size ?? 0;
      if (soma >= minimo) break;
    }
  }
  return soma;
}

const nomeDeProcesso = (arq: string): string => path.basename(arq).replace(/\.exe$/i, "").toLowerCase();
const DIA = 86_400_000, MB = 1024 * 1024;

/** O que já se sabe desta pasta, mesmo de uma versão atrás. Se não serve mais, entra em `falta`. */
function sabido(f: Falta, guardadas: Varreduras, falta: Falta[]): Varrida | undefined {
  const g = guardadas[f.pasta];
  // Na pasta solta, o que muda lá dentro nem sempre mexe na data dela: confere de novo uma vez por dia.
  if (!g || g.chave !== f.chave || ((f.solta || g.incerta) && Math.abs(Date.now() - g.em) > DIA)) falta.push(f);
  return g;
}
const exesDe = (pasta: string, versao: string, guardadas: Varreduras, falta: Falta[]): Exe[] => sabido({ pasta, chave: versao, solta: false }, guardadas, falta)?.exes ?? [];

/** Procura por dentro de cada pasta que falta, uma por vez, e entrega cada uma assim que acaba. */
export async function completar(falta: readonly Falta[], pronta: (pasta: string, v: Varrida) => void): Promise<void> {
  for (const f of falta) {
    const { exes: todos, inteira } = await procurarExes(f.pasta), exes = f.solta ? todos.filter((e) => e.unity || e.bytes >= 5 * MB) : todos;
    pronta(f.pasta, { chave: f.chave, em: Date.now(), exes, ...(f.solta ? { bytes: exes.length ? await pesaMaisQue(f.pasta, 150 * MB) : 0 } : {}), ...(!exes.length || !inteira ? { incerta: true as const } : {}) });
  }
}

// ── loja por loja ───────────────────────────────────────────────────────────────────

const ler = (arq: string): Promise<string | null> => fs.readFile(arq, "utf8").catch(() => null);
const existe = (p: string): Promise<boolean> => fs.access(p).then(() => true, () => false);
const listar = (p: string): Promise<string[]> => fs.readdir(p).catch(() => []);
const montar = (exes: Exe[]): Pick<Jogo, "processos" | "exe"> => ({ processos: [...new Set(exes.map((e) => nomeDeProcesso(e.arq)))], exe: exes[0]?.arq ?? null });

async function daSteam(raiz: string, guardadas: Varreduras, falta: Falta[]): Promise<{ jogos: Jogo[]; achados: Jogo[] }> {
  const vdf = await ler(path.join(raiz, "steamapps", "libraryfolders.vdf"));
  const vistas = new Set<string>(), jogos: Jogo[] = [], achados: Jogo[] = [];
  for (const lib of [raiz, ...bibliotecasDaSteam(vdf ?? "")]) {
    const apps = path.join(path.normalize(lib), "steamapps"), chave = apps.toLowerCase();
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    const donos = new Set<string>();
    for (const f of (await listar(apps)).filter((n) => /^appmanifest_\d+\.acf$/i.test(n))) {
      const m = lerManifestoSteam(await ler(path.join(apps, f)) ?? "");
      if (!m) continue;
      donos.add(m.pasta.toLowerCase());
      const pasta = path.join(apps, "common", m.pasta);
      if (!m.jogo || !m.pronto || !await existe(pasta)) continue;
      jogos.push({ id: `steam:${m.appid}`, nome: m.nome, loja: "steam", pasta, ...montar(exesDe(pasta, m.versao, guardadas, falta)), bytes: m.bytes, ultimoUso: m.ultimoUso, abrir: { url: `steam://rungameid/${m.appid}` } });
    }
    for (const nome of await listar(path.join(apps, "common"))) {
      if (donos.has(nome.toLowerCase()) || /^(steamworks shared|steam controller configs|screenshots)$/i.test(nome)) continue;
      const a = await acharNaPasta(path.join(apps, "common", nome), guardadas, falta);
      if (a) achados.push(a);
    }
  }
  return { jogos, achados };
}

/**
 * Pasta sem manifesto: quase sempre é sobra (configuração, trapo de instalação). Só conta com um
 * executável de jogo E peso de jogo: jogo desinstalado às vezes deixa o executável para trás.
 */
async function acharNaPasta(pasta: string, guardadas: Varreduras, falta: Falta[]): Promise<Jogo | null> {
  const s = await fs.stat(pasta).catch(() => null);
  if (!s?.isDirectory()) return null;
  const g = sabido({ pasta, chave: `solta:${Math.round(s.mtimeMs)}`, solta: true }, guardadas, falta);
  if (!g?.exes.length || (g.bytes ?? 0) < 150 * MB) return null;
  return { id: idDaPasta(pasta), nome: path.basename(pasta), loja: "pasta", pasta, ...montar(g.exes), bytes: null, ultimoUso: null, abrir: { exe: g.exes[0].arq } };
}
export const idDaPasta = (pasta: string): string => `pasta:${createHash("sha1").update(path.normalize(pasta).toLowerCase()).digest("hex").slice(0, 12)}`;

async function daEpic(raiz: string, guardadas: Varreduras, falta: Falta[]): Promise<Jogo[]> {
  const jogos: Jogo[] = [], dir = path.join(raiz, "Manifests");
  for (const f of (await listar(dir)).filter((n) => /\.item$/i.test(n))) {
    const m = lerManifestoEpic(await ler(path.join(dir, f)) ?? "");
    if (!m || !await existe(m.pasta)) continue;
    const pasta = path.normalize(m.pasta), exes = exesDe(pasta, m.versao, guardadas, falta);
    jogos.push({ id: `epic:${m.app}`, nome: m.nome, loja: "epic", pasta, ...montar(exes.length ? exes : [{ arq: path.join(pasta, m.exe), bytes: 0, unity: false }]), bytes: m.bytes, ultimoUso: null, abrir: { url: urlDaEpic(m) } });
  }
  return jogos;
}

async function doXbox(raizes: string[]): Promise<Jogo[]> {
  const jogos: Jogo[] = [];
  for (const raiz of raizes) for (const nome of await listar(raiz)) {
    const pasta = path.join(raiz, nome, "Content"), x = lerJogoXbox(await ler(path.join(pasta, "MicrosoftGame.config")) ?? "");
    if (!x) continue;
    const exe = path.join(pasta, x.exe), ajudante = path.join(pasta, "gamelaunchhelper.exe");
    // "ms-resource:…" é um texto que mora no pacote, não um nome.
    jogos.push({ id: `xbox:${x.id}`, nome: x.nome && !x.nome.startsWith("ms-resource") ? x.nome : nome, loja: "xbox", pasta, processos: [nomeDeProcesso(exe)], exe, bytes: null, ultimoUso: null, abrir: { exe: await existe(ajudante) ? ajudante : exe } });
  }
  return jogos;
}

async function daRiot(raiz: string): Promise<Jogo[]> {
  const cliente = path.join(raiz, "Riot Client", "RiotClientServices.exe"), jogos: Jogo[] = [];
  if (!await existe(cliente)) return jogos;
  for (const r of DA_RIOT) {
    const pasta = path.join(raiz, r.pasta), exe = path.join(pasta, r.exe);
    if (await existe(exe)) jogos.push({ id: `riot:${r.id}`, nome: r.nome, loja: "riot", pasta, processos: r.processos, exe, bytes: null, ultimoUso: null, abrir: { exe: cliente, args: [`--launch-product=${r.id}`, "--launch-patchline=live"] } });
  }
  return jogos;
}

/** Tudo o que as lojas dizem que há, na hora. O que falta procurar por dentro das pastas sai em `falta`. */
export async function varrer(r: Raizes, guardadas: Varreduras = {}, falta: Falta[] = []): Promise<{ jogos: Jogo[]; achados: Jogo[] }> {
  const [steam, epic, xbox, riot] = await Promise.all([r.steam ? daSteam(r.steam, guardadas, falta) : { jogos: [], achados: [] }, daEpic(r.epic, guardadas, falta), doXbox(r.xbox), daRiot(r.riot)]);
  return { jogos: [...steam.jogos, ...epic, ...xbox, ...riot], achados: steam.achados };
}

// ── neste PC ────────────────────────────────────────────────────────────────────────

interface Guardado { steam: string | null; varreduras: Varreduras }
let store: Store<Guardado> | null = null;
const loja = (): Store<Guardado> => (store ??= new Store<Guardado>({ name: "jogos-instalados", defaults: { steam: null, varreduras: {} } }));

const STEAM_PADRAO = "C:/Program Files (x86)/Steam";
const temBiblioteca = (p: string | null): Promise<boolean> => (p ? existe(path.join(p, "steamapps", "libraryfolders.vdf")) : Promise.resolve(false));
/** A pasta da Steam, para os jogos e para as capas que ela já guardou. */
export async function pastaDaSteam(): Promise<string | null> {
  const antes = loja().get("steam");
  if (await temBiblioteca(antes)) return antes;
  const doRegistro = await new Promise<string | null>((ok) => {
    execFile("reg.exe", ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"], { windowsHide: true, timeout: 5000 }, (e, saida) => ok(e ? null : /REG_SZ\s+(.+)/.exec(String(saida))?.[1].trim() ?? null));
  });
  for (const p of [doRegistro, STEAM_PADRAO]) if (await temBiblioteca(p)) { loja().set("steam", p); return p; }
  return null;
}

async function pastasDoXbox(): Promise<string[]> {
  const l: string[] = [];
  for (const d of ["C:/", "D:/", "E:/", "F:/"]) {
    const b = await fs.readFile(`${d}.GamingRoot`).catch(() => null), nome = b ? pastaDoGamingRoot(b) : null;
    l.push(path.join(d, "XboxGames"), ...(nome && nome.toLowerCase() !== "xboxgames" ? [path.join(d, nome)] : []));
  }
  return l;
}

export const PASTA_DA_EPIC = "C:/ProgramData/Epic/EpicGamesLauncher/Data";

let ultima: { em: number; v: { jogos: Jogo[]; achados: Jogo[] } } | null = null;
let lendo: Promise<{ jogos: Jogo[]; achados: Jogo[] }> | null = null;
let completando = false;
/**
 * Os jogos deste PC. O relógio do tempo de jogo aceita uma lista de até 10 minutos; a tela pede uma mais
 * nova por `vale`. Pedidos ao mesmo tempo dividem a mesma leitura.
 */
export function jogosInstalados(vale = 10 * 60_000): Promise<{ jogos: Jogo[]; achados: Jogo[] }> {
  if (process.platform !== "win32") return Promise.resolve({ jogos: [], achados: [] });
  if (ultima && Date.now() - ultima.em < vale && Date.now() >= ultima.em) return Promise.resolve(ultima.v);
  return (lendo ??= (async () => {
    const guardadas = loja().get("varreduras"), falta: Falta[] = [];
    const v = await varrer({ steam: await pastaDaSteam(), epic: PASTA_DA_EPIC, riot: "C:/Riot Games", xbox: await pastasDoXbox() }, guardadas, falta);
    ultima = { em: Date.now(), v };
    if (falta.length && !completando) {
      completando = true;
      // Cada pasta é gravada na hora: fechar o app no meio não joga fora o que já foi procurado.
      void completar(falta, (p, x) => { loja().set("varreduras", { ...loja().get("varreduras"), [p]: x }); ultima = null; }).then(async () => {
        const g = { ...loja().get("varreduras") }, sumiram: string[] = [];
        for (const p of Object.keys(g)) if (!await existe(p)) sumiram.push(p);
        if (sumiram.length) { for (const p of sumiram) delete g[p]; loja().set("varreduras", g); }
      }).catch((e) => console.warn("[jogos] procura nas pastas:", e)).finally(() => { completando = false; });
    }
    return v;
  })().finally(() => { lendo = null; }));
}
