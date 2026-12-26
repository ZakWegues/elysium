import Store from "electron-store";
import { diaLocal } from "../hora";
import { emReais, fotoDaLoja, lojaDaSteam, type JogoDaLoja } from "../jogos";
import { semAcento } from "../texto";

/**
 * Jogos grátis da Epic, promoções da Steam e a lista de desejos dele (25/12). Tudo de endereço
 * público, sem conta e sem chave. A última resposta fica guardada com a hora: sem internet, a tela
 * mostra a de antes e diz de quando é.
 */

const URL_GRATIS = "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR";
const LOJA_EPIC = "https://store.epicgames.com/pt-BR/";
type Cru = Record<string, unknown>;
const lista = (v: unknown): Cru[] => (Array.isArray(v) ? v as Cru[] : []);
const objeto = (v: unknown): Cru => (v && typeof v === "object" ? v as Cru : {});

export interface JogoGratis { nome: string; /** Preço normal em reais; null quando a Epic não diz ou veio em outra moeda. */ de: number | null; inicio: number; fim: number; imagem: string | null; url: string; /** Presente surpresa: o nome só sai no dia. */ surpresa: boolean }

/** A resposta da Epic → os de graça agora e os que já têm data, por ordem de começo. Pura. */
export function lerGratis(j: unknown): JogoGratis[] {
  const itens = lista(objeto(objeto(objeto(objeto(j).data).Catalog).searchStore).elements), achados: JogoGratis[] = [];
  for (const e of itens) {
    const promo = objeto(e.promotions), nome = String(e.title ?? "").trim().slice(0, 100);
    const ofertas = [...lista(promo.promotionalOffers), ...lista(promo.upcomingPromotionalOffers)].flatMap((p) => lista(p.promotionalOffers));
    // `discountPercentage` é quanto se paga: 0 é de graça; 50 é só metade do preço.
    const o = ofertas.map((x) => ({ inicio: Date.parse(String(x.startDate)), fim: Date.parse(String(x.endDate)), paga: objeto(x.discountSetting).discountPercentage }))
      .filter((x) => x.paga === 0 && x.fim > x.inicio).sort((a, b) => a.inicio - b.inicio)[0];
    if (!nome || !o) continue;
    const preco = objeto(objeto(e.price).totalPrice), casas = Number(objeto(preco.currencyInfo).decimals ?? 2), de = preco.currencyCode === "BRL" ? Number(preco.originalPrice) / 10 ** casas : 0;
    const imagens = lista(e.keyImages), imagem = ["OfferImageTall", "OfferImageWide", "DieselStoreFrontWide", "Thumbnail"].map((t) => fotoDaLoja(imagens.find((k) => k.type === t)?.url)).find(Boolean);
    const pagina = [...lista(objeto(e.catalogNs).mappings), ...lista(e.offerMappings)].map((m) => String(m.pageSlug ?? ""));
    const slug = [...pagina, String(e.productSlug ?? "").replace(/\/home$/, "")].find((s) => /^[\w-]+$/.test(s)), pacote = lista(e.categories).some((c) => c.path === "bundles");
    achados.push({ nome, de: de > 0 ? de : null, inicio: o.inicio, fim: o.fim, imagem: imagem ?? null, url: LOJA_EPIC + (slug ? `${pacote ? "bundles" : "p"}/${slug}` : "free-games"), surpresa: /^mystery game/i.test(nome) });
  }
  return achados.sort((a, b) => a.inicio - b.inicio);
}

export interface Preco { preco: number; de: number; desconto: number }
/** Uma resposta do `appdetails` para um jogo: o preço, ou null (de graça, fora de venda, ainda não saiu). Pura. */
export function lerPreco(j: unknown, appid: number): Preco | null {
  const p = objeto(objeto(objeto(objeto(j)[String(appid)]).data).price_overview);
  return typeof p.final === "number" && p.currency === "BRL" ? { preco: p.final / 100, de: (Number(p.initial) || p.final) / 100, desconto: Number(p.discount_percent) || 0 } : null;
}

export interface Achado { appid: number; nome: string; imagem: string | null; preco: number | null; de: number | null }
/** A busca pública da loja da Steam. Pura. */
export function lerBusca(j: unknown): Achado[] {
  return lista(objeto(j).items).filter((i) => i.type === "app" && Number(i.id) > 0 && i.name).map((i) => {
    const p = objeto(i.price), real = p.currency === "BRL" && typeof p.final === "number";
    return { appid: Number(i.id), nome: String(i.name).slice(0, 100), imagem: fotoDaLoja(i.tiny_image), preco: real ? Number(p.final) / 100 : null, de: real ? Number(p.initial) / 100 : null };
  }).slice(0, 12);
}

async function pegar(url: string): Promise<unknown> {
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`loja respondeu ${r.status}`);
  return r.json();
}
const STEAM = "https://store.steampowered.com/api/";
export async function buscarNaSteam(termo: string): Promise<Achado[]> {
  const t = termo.trim().slice(0, 80);
  return t.length < 2 ? [] : lerBusca(await pegar(`${STEAM}storesearch/?term=${encodeURIComponent(t)}&cc=br&l=brazilian`));
}

// ── a lista de desejos ──────────────────────────────────────────────────────────────

export interface Desejo {
  appid: number; nome: string; imagem: string | null;
  /** Avisar a partir deste preço; null = em qualquer desconto. */
  alvo: number | null;
  preco: number | null; de: number | null; desconto: number;
  /** Quando o preço foi visto. */
  em: number;
  /** O menor preço desta promoção que ele já sabe: só cair mais avisa de novo. */
  sabe: number | null;
}
const bom = (d: Desejo): boolean => d.preco !== null && (d.alvo !== null ? d.preco <= d.alvo : d.desconto > 0);

/** Põe os preços novos e diz de quais avisar. Sem resposta, fica como estava; null = a loja não vende agora. Pura. */
export function precosNovos(l: Desejo[], precos: ReadonlyMap<number, Preco | null>, agora: number): { lista: Desejo[]; cairam: Desejo[] } {
  const nova = l.map((d) => {
    const p = precos.get(d.appid);
    if (p === undefined) return d;
    if (!p) return { ...d, preco: null, de: null, desconto: 0, em: agora, sabe: null };
    const n = { ...d, ...p, em: agora };
    // A promoção acabou: a próxima, mesmo pelo mesmo preço, é novidade.
    return bom(n) ? n : { ...n, sabe: null };
  });
  return { lista: nova, cairam: nova.filter((d) => precos.has(d.appid) && bom(d) && (d.sabe === null || d.preco! < d.sabe)) };
}

/** Pura. */
export function textoDaQueda(l: Desejo[]): { titulo: string; corpo: string } {
  const um = (d: Desejo): string => `${d.nome} por ${emReais(d.preco!)}`;
  return l.length === 1
    ? { titulo: "Baixou de preço", corpo: `${um(l[0])}${l[0].desconto ? `, ${l[0].desconto}% mais barato` : ""} na Steam.` }
    : { titulo: `${l.length} jogos da sua lista baixaram`, corpo: `${l.slice(0, 3).map(um).join("; ")}${l.length > 3 ? ` e mais ${l.length - 3}` : ""}.` };
}

interface Guardado { gratis: { em: number; itens: JogoGratis[] } | null; promocoes: { em: number; itens: JogoDaLoja[] } | null; desejos: Desejo[]; ultimoAviso: string; /** Os de graça que já foram avisados. */ gratisVistos: string[] }
let store: Store<Guardado> | null = null;
const loja = (): Store<Guardado> => (store ??= new Store<Guardado>({ name: "jogos-ofertas", defaults: { gratis: null, promocoes: null, desejos: [], ultimoAviso: "", gratisVistos: [] } }));

export const desejos = (): Desejo[] => loja().get("desejos");
const MAX_DESEJOS = 100;

/** Põe na lista, ou muda o preço-alvo de quem já está. O nome e o preço vêm da loja, não de quem pediu. */
export async function desejar(appid: number, alvo: number | null, agora = Date.now()): Promise<Desejo[]> {
  if (!Number.isInteger(appid) || appid <= 0) throw new Error("Jogo inválido.");
  if (alvo !== null && !(alvo > 0 && alvo < 100_000)) throw new Error("Preço inválido.");
  const antes = desejos().find((d) => d.appid === appid);
  let novo: Desejo;
  if (antes) novo = { ...antes, alvo };
  else {
    if (desejos().length >= MAX_DESEJOS) throw new Error("A lista de desejos está cheia.");
    const j = await pegar(`${STEAM}appdetails?appids=${appid}&cc=br&l=brazilian&filters=basic,price_overview`).catch(() => { throw new Error("Não consegui falar com a Steam. Tente de novo daqui a pouco."); });
    const d = objeto(objeto(objeto(j)[String(appid)]).data), nome = String(d.name ?? "").trim().slice(0, 100), p = lerPreco(j, appid);
    if (!nome) throw new Error("A Steam não conhece esse jogo.");
    novo = { appid, nome, imagem: fotoDaLoja(d.header_image), alvo, preco: p?.preco ?? null, de: p?.de ?? null, desconto: p?.desconto ?? 0, em: agora, sabe: null };
  }
  // O preço de agora ele acabou de ver na tela: avisar dele seria repetir.
  novo.sabe = bom(novo) ? novo.preco : null;
  loja().set("desejos", [novo, ...desejos().filter((d) => d.appid !== appid)]);
  return desejos();
}
/** Os da cópia de segurança que ainda não estão aqui. O preço volta a ser conferido na próxima olhada. */
export function importarDesejos(l: unknown): number {
  const tem = new Set(desejos().map((d) => d.appid)), num = (x: unknown): number | null => (typeof x === "number" && x >= 0 && x < 100_000 ? x : null), novos: Desejo[] = [];
  for (const d of (Array.isArray(l) ? l : []) as Partial<Desejo>[]) {
    if (!d || !Number.isInteger(d.appid) || d.appid! <= 0 || typeof d.nome !== "string" || !d.nome.trim() || tem.has(d.appid!)) continue;
    tem.add(d.appid!);
    novos.push({ appid: d.appid!, nome: d.nome.trim().slice(0, 100), imagem: fotoDaLoja(d.imagem), alvo: num(d.alvo) || null, preco: num(d.preco), de: num(d.de), desconto: num(d.desconto) ?? 0, em: Number(d.em) || 0, sabe: num(d.sabe) });
  }
  const cabem = novos.slice(0, Math.max(0, MAX_DESEJOS - desejos().length));
  if (cabem.length) loja().set("desejos", [...desejos(), ...cabem]);
  return cabem.length;
}
export function tirarDesejo(appid: number): Desejo[] {
  loja().set("desejos", desejos().filter((d) => d.appid !== appid));
  return desejos();
}

/** Confere os preços da lista. Devolve o que avisar: no máximo um aviso por dia, com todos juntos. */
export async function conferirDesejos(agora = new Date()): Promise<{ titulo: string; corpo: string } | null> {
  const ids = desejos().map((d) => d.appid), precos = new Map<number, Preco | null>();
  if (!ids.length) return null;
  // Vários de uma vez só valem com este filtro.
  const j = await pegar(`${STEAM}appdetails?appids=${ids.join(",")}&cc=br&l=brazilian&filters=price_overview`).catch(() => null);
  for (const id of ids) if (objeto(objeto(j)[String(id)]).success === true) precos.set(id, lerPreco(j, id));
  // A lista é lida de novo aqui: ele pode ter mexido nela enquanto a loja respondia.
  const r = precosNovos(desejos(), precos, agora.getTime()), hoje = diaLocal(agora), avisa = r.cairam.length > 0 && loja().get("ultimoAviso") !== hoje;
  const avisados = new Set(avisa ? r.cairam.map((d) => d.appid) : []);
  loja().set("desejos", r.lista.map((d) => (avisados.has(d.appid) ? { ...d, sabe: d.preco } : d)));
  if (!avisa) return null;
  loja().set("ultimoAviso", hoje);
  return textoDaQueda(r.cairam);
}

/** Jogo de graça que ele ainda não sabe: um aviso só, com todos juntos. Pura. */
export function avisoDeGratis(gratis: readonly JogoGratis[], vistos: readonly string[], agora: number): { titulo: string; corpo: string; nomes: string[] } | null {
  const novos = gratis.filter((g) => !g.surpresa && g.inicio <= agora && g.fim > agora && !vistos.includes(g.nome));
  if (!novos.length) return null;
  const nomes = novos.map((g) => g.nome), ate = new Date(Math.min(...novos.map((g) => g.fim))).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  return { titulo: nomes.length > 1 ? "Jogos de graça na Epic" : "Jogo de graça na Epic", corpo: `${nomes.join(" e ")}. Dá para pegar até ${ate}, na aba Jogos.`, nomes };
}
/** No máximo um por dia, contando o aviso de preço. */
export async function conferirGratis(agora = new Date()): Promise<{ titulo: string; corpo: string } | null> {
  const hoje = diaLocal(agora); if (loja().get("ultimoAviso") === hoje) return null;
  const a = avisoDeGratis((await ofertas(false, agora.getTime())).gratis, loja().get("gratisVistos"), agora.getTime());
  if (!a) return null;
  loja().set("ultimoAviso", hoje); loja().set("gratisVistos", [...loja().get("gratisVistos"), ...a.nomes].slice(-60));
  return { titulo: a.titulo, corpo: a.corpo };
}

// ── as ofertas do dia ───────────────────────────────────────────────────────────────

export interface Ofertas {
  gratis: JogoGratis[]; emBreve: JogoGratis[]; promocoes: JogoDaLoja[];
  /** Hora da resposta mais velha das duas lojas; null = nunca chegou nada. */
  em: number | null;
  /** A última tentativa não deu certo: é a última que chegou. */
  velha: boolean;
}
const VALE = 3 * 3_600_000;
const vencida = (g: { em: number } | null, agora: number): boolean => !g || agora - g.em > VALE || agora < g.em;

/** Quando a última tentativa falhou; null = deu certo ou ainda não houve. */
let falhou: number | null = null;
const ESPERA = 10 * 60_000;

/** O que está guardado, já sem o que venceu. */
export function ofertasGuardadas(agora = Date.now()): Ofertas {
  const g = loja().get("gratis"), p = loja().get("promocoes"), vivos = (g?.itens ?? []).filter((x) => x.fim > agora), horas = [g?.em, p?.em].filter((x): x is number => !!x);
  return { gratis: vivos.filter((x) => x.inicio <= agora), emBreve: vivos.filter((x) => x.inicio > agora), promocoes: (p?.itens ?? []).filter((x) => !x.ate || x.ate > agora), em: horas.length ? Math.min(...horas) : null, velha: falhou !== null };
}

let buscando: Promise<void> | null = null;
async function atualizar(agora: number, forcar: boolean): Promise<boolean> {
  const falta = (g: { em: number } | null): boolean => forcar || vencida(g, agora);
  const [g, p] = await Promise.all([
    falta(loja().get("gratis")) ? pegar(URL_GRATIS).then((j) => ({ itens: lerGratis(j), ok: Array.isArray(objeto(objeto(objeto(objeto(j).data).Catalog).searchStore).elements) }), () => ({ itens: [], ok: false })) : null,
    // Vitrine sem jogo nenhum é resposta ruim, não o fim das promoções: a de antes fica.
    falta(loja().get("promocoes")) ? lojaDaSteam().then((l) => (l && l.promocoes.length + l.maisVendidos.length ? l : null)) : undefined,
  ]);
  if (g?.ok) loja().set("gratis", { em: agora, itens: g.itens });
  if (p) {
    // Os mais vendidos em promoção entram junto: a vitrine de ofertas sozinha só traz dez.
    const vistos = new Set<string>(), todos = [...p.promocoes, ...p.maisVendidos.filter((x) => x.desconto >= 30)].filter((x) => { const k = semAcento(x.nome); return !vistos.has(k) && !!vistos.add(k); });
    loja().set("promocoes", { em: agora, itens: todos.sort((a, b) => b.desconto - a.desconto) });
  }
  return g?.ok !== false && p !== null;
}
/** As ofertas, buscando de novo quando passam de 3 horas. Sem internet, as últimas, e só tenta de novo em 10 minutos. */
export async function ofertas(forcar = false, agora = Date.now()): Promise<Ofertas> {
  if (!forcar && ((!vencida(loja().get("gratis"), agora) && !vencida(loja().get("promocoes"), agora)) || (falhou !== null && agora >= falhou && agora - falhou < ESPERA))) return ofertasGuardadas(agora);
  await (buscando ??= atualizar(agora, forcar).then((ok) => { falhou = ok ? null : agora; }).finally(() => { buscando = null; }));
  return ofertasGuardadas(agora);
}
