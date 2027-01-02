import { semAcento } from "../texto";
import { abrirNoCelular } from "./maosDoCelular";
import type { Elemento, Fim, Janela, Maos } from "./tipos";

/**
 * O que o Lume faz no celular sem pensar (02/01): abrir a conversa de alguém no WhatsApp e tocar uma música no
 * Spotify. Antes cada toque esperava uma resposta da IA, e sem cota um pedido de quatro passos levou 211 s.
 * Abrir a conversa nunca envia nada. Null em qualquer dúvida: aí segue o caminho de sempre, com a IA.
 */
const norm = (t: string): string => semAcento(t).replace(/\s+/g, " ").trim();
/** Só letras e números: "Pai ❤️" e "pai" são o mesmo nome. */
const nome = (t: string): string => norm(t).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const ZAP = "(?:whats ?app|whats|zap ?zap|zap)(?: business)?", SPOTIFY = "spotify";
const ABRE = "(?:abr|entr|vai|vam|ir|acess|coloc|bot|poe|ponh|mostr)\\w*";
const CONVERSA = "(?:conversa|contato|chat|papo|mensagens)";
const RODEIO = /^(?:(?:lume|ei|ai|agora|depois|entao|por favor|pode|me|pra mim|tambem)[, ]+)+/;

/** O último app aberto pelas partes anteriores: "abre o WhatsApp" vale para o "entra na conversa da Ana" que vem depois. */
export function appDeAntes(antes: readonly string[]): string {
  for (const p of [...antes].reverse()) {
    const t = norm(p);
    if (new RegExp(`\\b${ZAP}\\b`).test(t)) return "whatsapp";
    if (new RegExp(`\\b${SPOTIFY}\\b`).test(t)) return "spotify";
    if (/^(?:abr|entr|vai|acess|volt)/.test(t) && !new RegExp(`\\b${CONVERSA}\\b`).test(t)) return t;
  }
  return "";
}

const NAO_E_GENTE = /\b(?:que|e|manda\w*|diz\w*|fal\w*|escrev\w*|respond\w*|lig\w*|foto|status|figurinha|audio|primeir\w|segund\w|ultim\w|recente|nao lid\w*|mensagem|mensagens|configurac\w*|nova|novo|arquivad\w*|tela|busca|pesquisa|canal|canais|comunidades?)\b/;
/** De quem é a conversa pedida ("meu pai", "Ana Clara", "família"), ou "". `antes`: as partes que já foram. Pura. */
export function conversaPedida(parte: string, antes: readonly string[] = []): string {
  const limpa = parte.normalize("NFC").replace(/[.!?]+$/, "").replace(/\s+/g, " ").trim(), t0 = semAcento(limpa);
  if (t0.length !== limpa.length) return "";
  const rodeio = RODEIO.exec(t0)?.[0].length ?? 0, t = t0.slice(rodeio), original = limpa.slice(rodeio);
  const la = appDeAntes(antes) === "whatsapp";
  const formas = [
    `^${ABRE} (?:(?:n?[oa]|em|pr[oa]|para [oa]) )?(?:meu )?${ZAP}(?: (?:n?[oa]|em|com))? (?:(?:${CONVERSA}|grupo) )?(?:com |d[oae]s? |de )?(.+)$`,
    `^${ABRE} (?:(?:n?[oa]|em|pr[oa]|para [oa]|uma) )?(?:${CONVERSA}|grupo) (?:com |d[oae]s? )(.+?) (?:n[oa]|pelo|do) (?:meu )?${ZAP}$`,
    ...(la ? [`^${ABRE} (?:(?:n?[oa]|em|pr[oa]|para [oa]) )?(?:${CONVERSA}|grupo) (?:com |d[oae]s? |(?=del[ea]$))(.+)$`, `^(?:procur|busc|pesquis|ach|encontr)\\w* (?:por |pel[oa] )?(?:[oa] )?(?:(?:${CONVERSA}|grupo) (?:d[oae]s? |com ))?(.+)$`] : []),
  ];
  for (const f of formas) {
    const m = new RegExp(f).exec(t); if (!m) continue;
    let quem = original.slice(t.lastIndexOf(m[1]), t.lastIndexOf(m[1]) + m[1].length).replace(/^(?:com |d[oae]s? |de )?(?:o |a |os |as )?(?:(?:conversa|contato|chat|grupo) (?:com |d[oae]s? ))?(?:o |a )?/i, "").trim();
    // "Procura meu pai, abre a conversa dele": é quem ele acabou de dizer.
    if (/^(?:dele|dela|ele|ela)$/i.test(quem)) quem = antes.length ? conversaPedida(antes[antes.length - 1], antes.slice(0, -1)) : "";
    return quem && quem.split(" ").length <= 5 && quem.length <= 40 && !NAO_E_GENTE.test(norm(quem)) ? quem : "";
  }
  return "";
}

/** "Meu pai" quase nunca está salvo assim. */
const PARENTES: [RegExp, string, RegExp][] = [
  [/^(?:meu )?(?:pai|papai)$/, "pai", /^(?:meu )?(?:pai|papai|paizao|painho|pae|dad)$/],
  [/^(?:minha )?(?:mae|mamae)$/, "mae", /^(?:minha )?(?:mae|mamae|maezinha|mainha|mom)$/],
];
const parente = (quem: string) => PARENTES.find(([r]) => r.test(nome(quem)));
/** O que digitar na busca do WhatsApp. Pura. */
export const buscaDe = (quem: string): string => { const p = parente(quem); return p ? (p[1] === "mae" ? "mãe" : p[1]) : quem.replace(/^(?:meu|minha) /i, ""); };

/** O nome de quem está na linha: a primeira parte que não é a descrição da foto. */
const nomeDaLinha = (e: Elemento): string => e.nome.split(" | ").map((x) => x.trim()).find((x) => x && !/^(?:foto|imagem|avatar|profile|\d+$)/i.test(x)) ?? "";
/** Qual linha é a da pessoa: uma só, ou os nomes em dúvida. Nome igual ganha de parecido ("Ana" e "Ana Trabalho"). Pura. */
export function escolherConversa(linhas: readonly Elemento[], quem: string): { certa?: Elemento; nomes: string[] } {
  const p = parente(quem), b = nome(buscaDe(quem)), possui = /^(?:meu|minha) /i.test(quem);
  const vistas = new Map<string, Elemento>();
  for (const e of linhas) { const n = nome(nomeDaLinha(e)); if (n && !vistas.has(n)) vistas.set(n, e); }
  const todas = [...vistas], iguais = todas.filter(([n]) => (p ? p[2].test(n) : n === b));
  if (iguais.length === 1) return { certa: iguais[0][1], nomes: [] };
  const parecidas = iguais.length ? iguais : todas.filter(([n]) => b.split(" ").every((w) => ` ${n} `.includes(` ${w} `)));
  // "Pai da Ana" não é o pai dele: com "meu", só o nome igual serve sem perguntar.
  return parecidas.length === 1 && !possui && !p ? { certa: parecidas[0][1], nomes: [] } : { nomes: parecidas.map(([, e]) => nomeDaLinha(e)).slice(0, 4) };
}

export interface ComoFazer {
  avisar(texto: string): void;
  perguntar(texto: string): Promise<string | null>;
  dormir(ms: number): Promise<void>;
  /** "Meu pai" → como está salvo. Só na memória do app. */
  contatos: Record<string, string>;
  guardar(quem: string, salvo: string): void;
}
const ler = (m: Maos): Promise<Janela> => m.pedir<Janela>("janela");
const tocar = async (m: Maos, e: Elemento): Promise<void> => { await m.pedir("clicar", { x: e.x, y: e.y, ms: 180, botao: "esquerdo", vezes: 1 }); await m.pedir("assentar", { max: 900 }); };
const ehBusca = (e: Elemento): boolean => /\b(?:pesquis|busc|procur|search)/.test(norm(e.nome));
const noZap = (j: Janela): boolean => /whats ?app/i.test(j.processo);
/** A conversa está aberta: há onde escrever a mensagem. */
const campoDeMensagem = (j: Janela): boolean => j.elementos.some((e) => e.tipo === "Edit" && /mensagem|message/.test(norm(e.nome)) && !ehBusca(e));
/** O nome no alto da conversa. */
const noAlto = (j: Janela, quem: string): boolean => { const alto = (j.tela?.h ?? 2400) * 0.15; return !!escolherConversa(j.elementos.filter((e) => e.t < alto && e.tipo !== "Edit"), quem).certa; };

/** Abre a conversa pela busca do próprio WhatsApp. Null: a tela não é a que se conhece, e a IA assume. */
export async function abrirConversa(m: Maos, dito: string, o: ComoFazer): Promise<Fim | null> {
  const chave = nome(dito); let quem = o.contatos[chave] ?? dito;
  let j = await ler(m);
  if (!noZap(j)) { o.avisar("Abrindo o WhatsApp"); if (!(await abrirNoCelular(m, "WhatsApp"))) return { fim: "erro", texto: "Não achei o WhatsApp neste celular." }; j = await ler(m); }
  if (j.bloqueada) return { fim: "erro", texto: "O WhatsApp está na sua lista de apps bloqueados para mim. Tire de lá em Ajustes, Lume." };
  const pronta = (n: string): Fim => ({ fim: "feito", texto: `Abri a conversa com ${n} no WhatsApp.` });
  let campo: Elemento | undefined;
  for (let i = 0; i < 6 && !campo; i++) {
    if (!noZap(j)) return null;
    if (campoDeMensagem(j)) { if (noAlto(j, quem)) return pronta(quem); await m.pedir("tecla", { combo: "esc" }); await m.pedir("assentar", { max: 900 }); j = await ler(m); continue; }
    campo = j.elementos.find((e) => e.tipo === "Edit" && (ehBusca(e) || e.foco));
    const lupa = campo ? undefined : j.elementos.find((e) => e.tipo !== "Text" && ehBusca(e));
    if (campo && !campo.foco) await tocar(m, campo); else if (lupa) await tocar(m, lupa);
    else if (!campo) { await m.pedir("tecla", { combo: "esc" }); await m.pedir("assentar", { max: 900 }); }
    if (!campo) j = await ler(m);
  }
  if (!campo) return null;
  for (let vez = 0; vez < 3; vez++) {
    o.avisar(`Procurando ${quem}`);
    await m.pedir("tecla", { combo: "ctrl+a" }); await m.pedir("escrever", { texto: buscaDe(quem), ritmo: 12 });
    let r: ReturnType<typeof escolherConversa> = { nomes: [] }, antes = "-";
    // A lista vai chegando aos poucos: vale quando duas olhadas seguidas dão o mesmo.
    for (let i = 0; i < 9; i++) {
      await o.dormir(300); j = await ler(m);
      const fundo = j.elementos.find((e) => e.tipo === "Edit"), linhas = j.elementos.filter((e) => e.tipo !== "Edit" && e.tipo !== "Text" && e.t > (fundo ? fundo.t + fundo.h / 2 : 0));
      r = escolherConversa(linhas, quem); const agora = r.certa ? nomeDaLinha(r.certa) : r.nomes.join("|");
      if (agora && agora === antes) break; antes = agora;
    }
    if (r.certa) {
      const salvo = nomeDaLinha(r.certa); await tocar(m, r.certa);
      for (let i = 0; i < 6; i++) { j = await ler(m); if (campoDeMensagem(j) || noZap(j) && !j.elementos.some((e) => e.tipo === "Edit" && ehBusca(e)) && noAlto(j, salvo)) { if (vez && nome(salvo) !== chave) o.guardar(chave, salvo); return pronta(salvo); } await o.dormir(300); }
      return null;
    }
    const resposta = await o.perguntar(r.nomes.length ? `Achei mais de um: ${r.nomes.join(", ")}. Qual deles?` : `Não achei "${quem}" no WhatsApp. Como essa pessoa está salva?`);
    if (!resposta?.trim()) return { fim: "parado", texto: "Parei." };
    quem = resposta.trim().replace(/[.!]+$/, "").replace(/^(?:(?:t[aá]|est[aá]|[eé]|foi)\s+)?(?:salv[oa]\s+)?(?:(?:como|por|com)\s+)?(?:(?:o|a)\s+)?/i, "").slice(0, 40) || resposta.trim();
  }
  return { fim: "erro", texto: `Não achei "${quem}" no WhatsApp.` };
}

const TOCA = "(?:toc|coloc|bot|poe|ponh|reproduz|ouv|escut|solt|met)\\w*";
const VAGA = /^(?:ela|ele|essa|esse|isso|a primeira|o primeiro|a musica|essa musica|uma musica|alguma musica|qualquer\b.*|algo\b.*|musicas?|um som|som|play|o play|pra tocar|para tocar)$/;
/** O nome da música pedida ("Lonely Day do System of a Down"), ou "". `antes`: as partes que já foram. Pura. */
export function musicaPedida(parte: string, antes: readonly string[] = []): string {
  const limpa = parte.normalize("NFC").replace(/[.!?]+$/, "").replace(/\s+/g, " ").trim(), t0 = semAcento(limpa);
  if (t0.length !== limpa.length) return "";
  const rodeio = RODEIO.exec(t0)?.[0].length ?? 0, t = t0.slice(rodeio), original = limpa.slice(rodeio);
  const la = appDeAntes(antes) === "spotify", diz = /\bspotify\b/.test(t), musica = /\bmusicas?\b/.test(t);
  // "Toca no botão azul", "coloca no mudo": não é música.
  if (/^toc\w* (?:em|n[oa]s?|aqui|ali|la|ness[ea]|nel[ea])\b(?! spotify)/.test(t) || /\b(?:volume|alarme|timer|youtube|video|campainha|pausa\w*|proxima|anterior|fila|curtidas|favoritas|aleatori\w*)\b/.test(t)) return "";
  const procura = la && /^(?:pesquis|procur|busc|ach)\w* /.exec(t), abre = diz && /^(?:abr|entr|vai)\w* /.exec(t), toca = new RegExp(`^${TOCA} `).exec(t);
  // "Procura Lonely Day", e depois "coloca pra tocar" ou "dá play".
  if (la && (/^d[ae]r? (?:o )?play\b/.test(t) || toca && VAGA.test(t.slice(toca[0].length)))) { const u = antes[antes.length - 1] ?? ""; return /^(?:pesquis|procur|busc|ach)/.test(norm(u)) ? musicaPedida(`toca ${u.replace(/^\S+ /, "")}`, antes.slice(0, -1)) : ""; }
  const verbo = procura ? (/(?: e|,) (?:d[ae]r? (?:o )?play|toc\w*|coloc\w* (?:pra|para) tocar)(?: (?:ela|a primeira))?$/.test(t) ? procura : null) : abre ? (/\bspotify (?:na|em|com|n?uma|a)\b/.test(t) ? abre : null) : toca && (/^toc|^reproduz|^ouv|^escut/.test(t) || diz || musica || la) ? toca : null;
  if (!verbo) return "";
  let q = original.slice(verbo[0].length).replace(/(?: e|,) (?:d[aáeê]r? (?:o )?play|toc\w*|coloc\w* (?:pra|para) tocar)(?: (?:ela|a primeira))?$/i, "");
  q = q.replace(/^(?:pra|para) tocar /i, "").replace(/^(?:(?:n?o|pelo|em|do) )?(?:meu )?spotify[,:]? ?/i, "").replace(/[, ]*\b(?:n?o|pelo|do) (?:meu )?spotify$/i, "")
    .replace(/^(?:(?:em |n)?(?:uma?|a|o)|na|em) (?=m[uú]sica)/i, "").replace(/^m[uú]sica(?: espec[ií]fica)?(?: chamada| que se chama)?[,:]? ?/i, "").replace(/^(?:pra|para) tocar /i, "").trim();
  return q.length > 1 && q.length <= 100 && !VAGA.test(norm(q)) ? q : "";
}

export interface SpotifyDele {
  ligado: boolean;
  achar(busca: string): Promise<{ uri: string; nome: string } | null>;
  /** Dá o play no celular. false: o Spotify de lá ainda está dormindo, ou a conta não deixa. */
  tocar(uri: string): Promise<boolean>;
}
const tocando = (j: Janela): boolean => j.elementos.some((e) => /^(?:pausar|pause)\b/.test(norm(e.nome)));
/** Acha a música, dá o play no celular e confere. Null: não deu para saber, e a IA assume. */
export async function tocarNoSpotify(m: Maos, busca: string, s: SpotifyDele, o: Pick<ComoFazer, "avisar" | "dormir">, mostrar = false): Promise<Fim | null> {
  const abrir = async (url: string): Promise<boolean> => { const r = await m.pedir<{ aberto?: string }>("abrir", { nome: "", url }); await m.pedir("assentar", { max: 1800 }); return /spotify/i.test(r.aberto ?? "") || /spotify/i.test((await ler(m)).processo); };
  o.avisar(`Procurando ${busca} no Spotify`);
  const f = s.ligado ? await s.achar(busca).catch(() => undefined) : undefined;
  if (f === null) return { fim: "erro", texto: `Não achei "${busca}" no Spotify. Me diz o nome e o artista de novo?` };
  if (f) {
    const feito: Fim = { fim: "feito", texto: `Tocando ${f.nome}, no Spotify do celular.` };
    if (await s.tocar(f.uri)) { if (mostrar) await abrirNoCelular(m, "Spotify").catch(() => null); return feito; }
    const [, tipo, id] = f.uri.split(":");
    if (!(await abrir(`https://open.spotify.com/${tipo}/${id}`))) return null;
    // O app acorda em alguns segundos; aí o play entra.
    for (let i = 0; i < 6; i++) { if (await s.tocar(f.uri)) return feito; await o.dormir(900); }
    const play = (await ler(m)).elementos.find((e) => e.tipo !== "Text" && /^(?:tocar|reproduzir|play)\b/.test(norm(e.nome)));
    if (play) { await tocar(m, play); if (tocando(await ler(m))) return feito; }
    return { fim: "feito", texto: `Abri ${f.nome} no Spotify. É só dar o play.` };
  }
  if (!(await abrir(`https://open.spotify.com/search/${encodeURIComponent(busca)}`))) return null;
  const palavras = nome(busca).split(" ").filter((w) => !/^(?:d[oae]s?|by|the|[oa])$/.test(w));
  for (let i = 0; i < 6; i++) {
    const j = await ler(m), linha = j.elementos.find((e) => !["Edit", "Text"].includes(e.tipo) && palavras.length > 0 && palavras.every((w) => ` ${nome(e.nome)} `.includes(` ${w} `)) && !ehBusca(e));
    if (linha) { await tocar(m, linha); await o.dormir(700); return tocando(await ler(m)) ? { fim: "feito", texto: `Tocando ${nomeDaLinha(linha)}, no Spotify do celular.` } : null; }
    await o.dormir(500);
  }
  return null;
}

/** "Meu pai" → como está salvo no WhatsApp. */
export const limparContatos = (x: unknown): Record<string, string> => Object.fromEntries(Object.entries(x && typeof x === "object" && !Array.isArray(x) ? x : {}).filter((p): p is [string, string] => typeof p[1] === "string" && p[1].length <= 60).slice(-100));
