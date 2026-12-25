import { acharNaWeb } from "../services/pesquisa";

/** "Abre o X" abre o site X (24/12), não a pesquisa por X. Os mais pedidos saem na hora; os outros, pela busca. */
const CONHECIDOS: Record<string, string> = {
  youtube: "youtube.com", youtubemusic: "music.youtube.com", google: "google.com", gmail: "mail.google.com", email: "mail.google.com", meuemail: "mail.google.com", googledrive: "drive.google.com", drive: "drive.google.com",
  googledocs: "docs.google.com", googlemaps: "maps.google.com", maps: "maps.google.com", googletradutor: "translate.google.com", tradutor: "translate.google.com",
  googleclassroom: "classroom.google.com", classroom: "classroom.google.com", googleagenda: "calendar.google.com", instagram: "instagram.com", insta: "instagram.com", twitter: "x.com", x: "x.com",
  facebook: "facebook.com", tiktok: "tiktok.com", whatsapp: "web.whatsapp.com", whatsappweb: "web.whatsapp.com", whats: "web.whatsapp.com", zap: "web.whatsapp.com", wpp: "web.whatsapp.com", yt: "youtube.com", face: "facebook.com", twitch: "twitch.tv", reddit: "reddit.com", pinterest: "pinterest.com",
  linkedin: "linkedin.com", netflix: "netflix.com", primevideo: "primevideo.com", disneyplus: "disneyplus.com", max: "max.com", crunchyroll: "crunchyroll.com", globoplay: "globoplay.globo.com",
  github: "github.com", chatgpt: "chatgpt.com", gemini: "gemini.google.com", spotify: "open.spotify.com", wikipedia: "pt.wikipedia.org", canva: "canva.com", figma: "figma.com", notion: "notion.so",
  mercadolivre: "mercadolivre.com.br", amazon: "amazon.com.br", shopee: "shopee.com.br", geoguessr: "geoguessr.com", openguessr: "openguessr.com", worldguessr: "worldguessr.com",
  chess: "chess.com", chesscom: "chess.com", lichess: "lichess.org", termo: "term.ooo", "2048": "play2048.co", sudoku: "sudoku.com", roblox: "roblox.com", g1: "g1.globo.com", kabum: "kabum.com.br",
};
const DO_WINDOWS = /^(notepad|bloconotas|paint|explorer|explorador|terminal|cmd|calculadora|configuracoes|lixeira|camera|relogio|fotos)$/;
const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** O nome como fica no endereço: "o site do Geo Guessr" → "geoguessr". Pura. */
export const nomeDeSite = (t: string): string => plano(t).replace(/\b(?:no|pelo|usando o) (?:google )?(?:chrome|navegador|edge|brave|firefox|opera)\b/g, " ")
  .replace(/^\s*(?:(?:o|a|os|as|do|da|de|no|na|site|pagina|jogo|link) )+/, "").replace(/[^a-z0-9]/g, "");

/** Quantas letras de diferença, até 3. Pura. */
export function diferenca(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); l = n; }
  return Math.min(3, l[b.length]);
}
export const parecido = (a: string, b: string): boolean => a === b || (a.length >= 7 && diferenca(a, b) <= 2) || (a.length >= 5 && diferenca(a, b) <= 1);

/** Já é um endereço, ou é dos conhecidos (mesmo com uma letra trocada)? Pura. */
export function siteConhecido(nome: string): string | null {
  const dito = plano(nome).trim().match(/(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com|org|net|br|io|gov|edu|tv|app|dev|gg|me|co|ooo))(\/\S*)?$/);
  if (dito) return `https://${dito[1]}${dito[2] ?? ""}`;
  const n = nomeDeSite(nome); if (!n || DO_WINDOWS.test(n)) return null;
  const k = n in CONHECIDOS ? n : Object.keys(CONHECIDOS).find((c) => c.length >= 6 && parecido(n, c));
  return k ? `https://${CONHECIDOS[k]}` : null;
}
/** Aqui o nome do site vem antes do nome do portal: brasilescola.uol.com.br. */
const PORTAL = /\.(uol|globo|google|terra|ig|abril|estadao)\.com(\.br)?$/;
/** Nos resultados da busca, a página inicial do site que tem esse nome; ou nada. Pura. */
export function escolherSite(nome: string, achados: { url: string }[]): string | null {
  const n = nomeDeSite(nome); if (n.length < 3) return null;
  const casas = achados.flatMap((a) => { try { const u = new URL(a.url), p = u.hostname.replace(/^www\./, "").split("."); return u.protocol === "https:" ? [{ host: u.hostname, nome: (PORTAL.test(u.hostname) ? p[0] : p.slice(0, -1).filter((x) => !["com", "org", "gov", "net", "edu"].includes(x)).at(-1) ?? "").replace(/-/g, "") }] : []; } catch { return []; } });
  const c = casas.find((x) => x.nome === n) ?? casas.find((x) => parecido(n, x.nome));
  return c ? `https://${c.host}` : null;
}
export async function acharSite(nome: string): Promise<string | null> {
  const n = nomeDeSite(nome);
  return siteConhecido(nome) ?? (n.length < 3 || DO_WINDOWS.test(n) ? null : escolherSite(nome, await acharNaWeb(`${nome} site oficial`, 8).catch(() => [])));
}
/** Ele quer o site aberto, não uma pesquisa. Pura. */
export const querAbrir = (pedido: string): boolean => { const t = plano(pedido); return /\b(abr[aei]\w*|entr[ae]\w*|acess[ae]\w*)\b/.test(t) && !/\b(pesquis|busc|procur|acha|encontr)/.test(t); };
