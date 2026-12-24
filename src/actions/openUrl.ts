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

export async function openUrl(urlOrQuery: string): Promise<string> {
  let { url, busca } = urlDoPedido(urlOrQuery);
  // 14/12: pedido do celular abre no celular ("nada abre sozinho no PC"); só com "no PC" vai para lá.
  const { abrirNoCelularAtual, pedidoAtual } = await import("../services/contextoComando");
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
