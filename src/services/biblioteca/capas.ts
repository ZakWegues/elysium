import { app, nativeImage } from "electron";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { coresDominantes } from "../corDaCapa";
import { PASTA_DA_EPIC, pastaDaSteam, type Jogo } from "./lojas";

/**
 * A capa oficial de cada jogo (25/12), guardada na pasta do app (`capas-jogos/`). Vem primeiro do que
 * a loja já baixou neste PC; só depois da internet, e só dos endereços públicos da própria loja. Sem
 * capa, vão as cores do ícone do jogo, e a tela desenha o cartão.
 */

export interface Capa { mime: string | null; base64: string | null; cores: string[] }

/** O tipo pelos primeiros bytes: página de erro com nome de imagem não passa. Pura. */
export function tipoDaImagem(b: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b.length < 100) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.readUInt32BE(0) === 0x89504e47) return "image/png";
  return b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" ? "image/webp" : null;
}

const TETO = 3_000_000;
/** É imagem e o app consegue abrir? O leitor do app não conhece webp: esse vale pelos primeiros bytes. */
function abre(b: Buffer): boolean {
  const t = tipoDaImagem(b);
  return t === "image/webp" || (!!t && !nativeImage.createFromBuffer(b).isEmpty());
}

/**
 * A capa em pé que a Steam já guardou: direto na pasta do jogo ou, no jeito novo, numa pasta por versão.
 * Apesar do nome, `library_capsule` também é em pé (300x450).
 */
export async function capaDaSteamNoDisco(steam: string, appid: string): Promise<Buffer | null> {
  const raiz = path.join(steam, "appcache", "librarycache", appid), itens = await fs.readdir(raiz, { withFileTypes: true }).catch(() => []);
  const arquivos: string[] = itens.filter((e) => e.isFile()).map((e) => e.name);
  for (const d of itens) if (d.isDirectory()) arquivos.push(...(await fs.readdir(path.join(raiz, d.name)).catch(() => [])).map((f) => path.join(d.name, f)));
  for (const nome of [/^library_600x900.*\.(jpg|png)$/i, /^library_capsule.*\.(jpg|png)$/i]) {
    const f = arquivos.find((a) => nome.test(path.basename(a)));
    if (f) return (await fs.stat(path.join(raiz, f)).catch(() => null))?.size! <= TETO ? fs.readFile(path.join(raiz, f)).catch(() => null) : null;
  }
  return null;
}

/** O endereço da capa em pé no catálogo que a Epic guarda no PC (JSON em base64). Pura. */
export function capaNoCatalogoDaEpic(catalogo: string, appName: string): string | null {
  try {
    const l = JSON.parse(Buffer.from(catalogo, "base64").toString("utf8")) as { releaseInfo?: { appId?: string }[]; keyImages?: { type?: string; url?: string }[] }[];
    const item = l.find((x) => x.releaseInfo?.some((r) => r.appId === appName));
    const url = ["DieselGameBoxTall", "OfferImageTall"].map((t) => item?.keyImages?.find((k) => k.type === t)?.url).find(Boolean);
    return url && /^https:\/\/cdn\d?\.epicgames\.com\//.test(url) ? url : null;
  } catch { return null; }
}

/** null = a loja não tem (ou não serve); undefined = não deu para falar com ela. */
export async function baixar(url: string): Promise<Buffer | null | undefined> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (r.status >= 500) return undefined;
    if (!r.ok || !r.body || Number(r.headers.get("content-length")) > TETO) return null;
    const partes: Uint8Array[] = [];
    let total = 0;
    // Sair do laço no meio também larga a conexão: o resto não é baixado.
    for await (const p of r.body as unknown as AsyncIterable<Uint8Array>) { if ((total += p.length) > TETO) return null; partes.push(p); }
    const b = Buffer.concat(partes);
    return abre(b) ? b : null;
  } catch { return undefined; }
}

let catalogo: Promise<string | null> | null = null;
/** O catálogo da Epic, lido uma vez para a tela inteira de capas e largado logo depois. */
function catalogoDaEpic(): Promise<string | null> {
  if (!catalogo) { catalogo = fs.readFile(path.join(PASTA_DA_EPIC, "Catalog", "catcache.bin"), "utf8").catch(() => null); setTimeout(() => { catalogo = null; }, 30_000).unref(); }
  return catalogo;
}

async function buscarCapa(j: Jogo): Promise<Buffer | null | undefined> {
  const chave = j.id.slice(j.id.indexOf(":") + 1);
  if (j.loja === "steam") {
    const steam = await pastaDaSteam(), local = steam ? await capaDaSteamNoDisco(steam, chave) : null;
    return local && abre(local) ? local : baixar(`https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${chave}/library_600x900.jpg`);
  }
  if (j.loja === "epic") {
    const cat = await catalogoDaEpic(), url = cat ? capaNoCatalogoDaEpic(cat, chave) : null;
    // A loja encolhe a imagem no servidor: 39 KB em vez de 280.
    return url ? baixar(`${url}?h=800&w=600&resize=1&quality=medium`) : null;
  }
  return null;
}

function coresDe(img: Electron.NativeImage): string[] {
  return img.isEmpty() ? [] : coresDominantes(img.resize({ width: 24, height: 24 }).toBitmap());
}
async function coresDoIcone(exe: string | null): Promise<string[]> {
  try { return exe ? coresDe(await app.getFileIcon(exe, { size: "large" })) : []; } catch { return []; }
}

const arquivoDa = (id: string): string => path.join(app.getPath("userData"), "capas-jogos", id.replace(/[^\w.-]/g, "_"));
/** Quem ficou sem capa, e até quando não adianta tentar de novo. */
const semCapa = new Map<string, number>();
const andando = new Map<string, Promise<Capa>>();

async function fazer(j: Jogo): Promise<Capa> {
  const arq = arquivoDa(j.id);
  let b: Buffer | null | undefined = await fs.readFile(arq).catch(() => null);
  // Arquivo vazio ou estragado não é capa: busca de novo.
  if (b && !abre(b)) b = null;
  if (!b && Date.now() >= (semCapa.get(j.id) ?? 0)) {
    b = await buscarCapa(j);
    if (b) { await fs.mkdir(path.dirname(arq), { recursive: true }); await fs.writeFile(`${arq}.novo`, b); await fs.rename(`${arq}.novo`, arq); } else semCapa.set(j.id, Date.now() + (b === undefined ? 10 * 60_000 : 6 * 3_600_000));
  }
  if (!b) return { mime: null, base64: null, cores: await coresDoIcone(j.exe) };
  let cores: string[] = [];
  try { cores = coresDe(nativeImage.createFromBuffer(b)); } catch { /* sem cor: a capa basta */ }
  return { mime: tipoDaImagem(b), base64: b.toString("base64"), cores };
}

/** A capa do jogo, ou só as cores dele. Dois pedidos da mesma capa dividem a busca. */
export function capaDoJogo(j: Jogo): Promise<Capa> {
  let p = andando.get(j.id);
  if (!p) { p = fazer(j).finally(() => andando.delete(j.id)); andando.set(j.id, p); }
  return p;
}
