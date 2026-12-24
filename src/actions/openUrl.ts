import { shell } from "electron";
import { focarNavegador } from "./janelas";
import { rodarPs } from "./ps";

const SITE_MAP: Record<string, string> = {
  youtube: "https://youtube.com",
  "youtube music": "https://music.youtube.com",
  google: "https://google.com",
  gmail: "https://mail.google.com",
  instagram: "https://instagram.com",
  twitter: "https://twitter.com",
  "x.com": "https://x.com",
  facebook: "https://facebook.com",
  whatsapp: "https://web.whatsapp.com",
  twitch: "https://twitch.tv",
  reddit: "https://reddit.com",
  netflix: "https://netflix.com",
  github: "https://github.com",
  chatgpt: "https://chat.openai.com",
  spotify: "https://open.spotify.com",
};

const YT_SEARCH = "https://www.youtube.com/results?search_query=";
const GOOGLE_SEARCH = "https://www.google.com/search?q=";

/** O endereço que abre para o pedido (URL, site conhecido ou busca do Google). Pura. */
export function urlDoPedido(urlOrQuery: string): { url: string; busca: boolean } {
  try {
    const u = new URL(urlOrQuery);
    if (u.protocol === "http:" || u.protocol === "https:") return { url: urlOrQuery, busca: false };
  } catch { /* não é URL */ }
  const conhecido = SITE_MAP[urlOrQuery.toLowerCase().trim()];
  if (conhecido) return { url: conhecido, busca: false };
  return { url: GOOGLE_SEARCH + encodeURIComponent(urlOrQuery), busca: true };
}

/** "no PC", "no computador", "no notebook" dito no pedido. Pura. */
export function pediuNoPc(texto: string | undefined): boolean {
  return /\b(n[oa]|pel[oa]|pr[oa]) (meu |minha )?(pc|computador|notebook|desktop)\b/i.test(texto ?? "");
}

/** "abre o GitHub" → "GitHub". Pediu o site, a aba ou o navegador, ou algo a mais: "". Pura. */
export function programaDito(pedido: string | undefined): string {
  const t = (pedido ?? "").trim().replace(/[.!?]+$/, "").replace(/[,\s]+(?:n[oa]|pel[oa]) (?:meu |minha )?(?:pc|computador|notebook|desktop)\b/i, "").replace(/[,\s]+(?:por favor|pra mim|para mim|a[íi]|agora)$/i, "");
  const m = /^(?:(?:oi|ei|ely|elysium|por favor|agora|pode|consegue)[,\s]+)*(?:abre|abra|abrir|inicia|inicie|entra n[oa]|acessa)\s+(?:(?:o|a|os|as|meu|minha)\s+)?(?:(?:app|aplicativo|programa)\s+(?:d[oae]\s+)?)?(.{2,40})$/i.exec(t);
  return m && m[1].split(/\s+/).length <= 4 && !/\b(site|p[aá]gina|aba|link|navegador|chrome|edge|firefox|brave|opera|e|com|pra|para|que)\b|[./:]/i.test(m[1]) ? m[1].trim() : "";
}

export async function openUrl(urlOrQuery: string): Promise<string> {
  let { url, busca } = urlDoPedido(urlOrQuery);
  // 14/12: pedido do celular abre no celular ("nada abre sozinho no PC"); só com "no PC" vai para lá.
  const { abrirNoCelularAtual, pedidoAtual } = await import("../services/contextoComando");
  // 24/12: "abre o GitHub" com o programa instalado neste PC é o programa, não o site.
  const { aparelhoDoPedido } = await import("../services/contextoComando"), dito = programaDito(pedidoAtual());
  if (dito && (aparelhoDoPedido() === "pc" || pediuNoPc(pedidoAtual()))) {
    const { abrirInstalado, appsInstalados } = await import("./appsInstalados"), { acharNome } = await import("../services/acharApp");
    const lista = await appsInstalados().catch(() => []), nome = acharNome(dito, lista.map((a) => a.nome)), app = lista.find((a) => a.nome === nome);
    if (app) return abrirInstalado(app.appId);
  }
  // "Abre o X" é o site, não a pesquisa por ele.
  if (busca) { const { acharSite, querAbrir } = await import("./sites"), s = querAbrir(pedidoAtual() ?? "") ? await acharSite(urlOrQuery) : null; if (s) { url = s; busca = false; } }
  if (!pediuNoPc(pedidoAtual()) && abrirNoCelularAtual({ rotulo: busca ? `Pesquisa: ${urlOrQuery.slice(0, 40)}` : urlOrQuery.slice(0, 40), url })) {
    return busca ? `Abri a pesquisa de "${urlOrQuery}" aqui no celular.` : `Abrindo ${urlOrQuery} no celular.`;
  }
  await shell.openExternal(url);
  return busca ? `Pesquisando "${urlOrQuery}" no Google.` : `Abrindo ${urlOrQuery}.`;
}

const EXE_DO_NAVEGADOR: Record<string, string> = {
  chrome: "chrome", "google chrome": "chrome", edge: "msedge", "microsoft edge": "msedge", brave: "brave", firefox: "firefox", opera: "opera",
};

/**
 * Abre a página no navegador DESTE PC e traz a janela para a frente: aberta a pedido do celular, ela
 * ficava atrás do que estava na tela (22/12). Sem o navegador dito, ou sem ele instalado, o padrão.
 */
export async function abrirNoNavegador(url: string, navegador?: string, titulo?: RegExp): Promise<void> {
  const exe = navegador ? EXE_DO_NAVEGADOR[navegador] : undefined;
  const r = exe ? await rodarPs("Start-Process -FilePath $env:NX_EXE -ArgumentList $env:NX_URL -ErrorAction Stop", { NX_EXE: `${exe}.exe`, NX_URL: url }, { timeoutMs: 10_000 }).catch(() => null) : null;
  if (r?.codigo !== 0) await shell.openExternal(url);
  void focarNavegador(titulo).catch(() => {});
}
