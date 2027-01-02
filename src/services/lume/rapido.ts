// Pedidos simples ("abre a pasta X", "clica em Y") viram passos na hora, sem esperar o cérebro.
import { acharNome } from "../acharApp";
import { zonaDoPedido } from "./navegador";
import type { Atalho, Elemento, Janela, Passo } from "./tipos";

export type LerArea = (alvo: string, unico: (els: Elemento[], alvo: string) => Elemento | null) => Promise<{ elementos: Elemento[]; coberto: boolean }>;
const limpo = (t: unknown): string => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}+#. ]/gu, " ").replace(/\s+/g, " ").trim().replace(/\.$/, "");
const semExtensao = (n: string): string => n.replace(/\.(lnk|url|exe|txt|pdf|docx?|xlsx?|pptx?|png|jpe?g|zip|mp4|mp3|bat)$/i, "");
const NA_AREA = / (?:que (?:ta|esta|fica|tem) )?(?:ai |aqui )?(?:na|no|da|do) (?:minha |meu )?(?:area de trabalho|aba de trabalho|desktop)$/;

/** Entende o pedido, ou devolve null quando ele tem mais de uma parte ou não é abrir/clicar. */
export function entender(pedido: string): { alvo: string; area: boolean; abrir: boolean; /** "Volta pras notas": se for um programa, é trazer para a frente. */ ir: boolean } | null {
  let t = limpo(pedido).replace(/^(?:(?:mano|cara|ei|o|lume|por favor|pode|consegue|quero que voce|voce) )+/, "").replace(/ (?:por favor|pra mim|para mim|ai)$/, "");
  t = t.replace(/^(?:troc|mud|pass)\w* (?:de janela )?(?:pr[ao]|para) (?:o |a )?(?:(?:janela|tela) d[oa] )?(?!proxim|outr|aba|esquerd|direit)/, "volta pra ").replace(/^(?:traz|traga|coloc\w*|bot\w*|poe) (.+) (?:pra|para a|na) frente$/, "volta pra $1");
  const area = NA_AREA.test(t);
  t = t.replace(NA_AREA, "");
  const m = t.match(/^(abre|abrir|abra|entra|entrar|entre|clica|clicar|clique|aperta|aperte|seleciona|selecione|acessa|acessar|vai|ir|volta|voltar|volte) (.+)$/);
  if (!m) return null;
  let alvo = m[2].replace(/^(?:so|apenas|somente) /, "").replace(/^(?:em|no|na|nos|nas|pras?|para|pros?|ate|ao|a|o|as|os) /, "").replace(/^(?:em|as?|os?) /, "")
    .replace(/^(?:pasta|botao|aba|parte|icone|programa|aplicativo|app|arquivo|link|pagina|tela|menu|opcao|jogo) (?:(?:do|da|de|dos|das|chamad[oa]) )?/, "").trim();
  // Mais de uma ordem, ou uma descrição em vez de um nome: fica para o cérebro.
  if (!alvo || alvo.split(" ").length > 5 || /^(?:el[ea]s?|iss[oa]|ess[ea]|est[ea]|de novo)$/.test(alvo) || /^(?:primeir|segund|terceir|quart|quint|ultim|mesm)[oa]s?\b/.test(alvo) || /\b(depois|entao|que|quando|escreve|escrever|manda|mandar|procura|pesquisa|e (?:clica|abre|entra|escreve|manda|vai|fecha|procura|pesquisa))\b/.test(alvo)) return null;
  return { alvo, area, abrir: /^(abr|acess)/.test(m[1]), ir: /^(vai|ir|volt|entr)/.test(m[1]) };
}

// Onde a busca já cai no resultado pelo endereço.
const BUSCAS: [RegExp, string][] = [
  [/^(navegador|google|internet|web|chrome|brave|edge)$/, "https://www.google.com/search?q="], [/^(?:google )?imagens(?: do google)?$/, "https://www.google.com/search?tbm=isch&q="],
  [/^(youtube|yt)$/, "https://www.youtube.com/results?search_query="], [/^youtube music$/, "https://music.youtube.com/search?q="], [/^(git ?hub)$/, "https://github.com/search?q="],
  [/^(google maps|maps|mapa)$/, "https://www.google.com/maps/search/"], [/^wikipedia$/, "https://pt.wikipedia.org/w/index.php?search="], [/^mercado livre$/, "https://lista.mercadolivre.com.br/"],
  [/^amazon$/, "https://www.amazon.com.br/s?k="], [/^steam$/, "https://store.steampowered.com/search/?term="], [/^twitch$/, "https://www.twitch.tv/search?term="], [/^tik ?tok$/, "https://www.tiktok.com/search?q="], [/^reddit$/, "https://www.reddit.com/search/?q="], [/^(?:google )?play ?store$/, "https://play.google.com/store/search?c=apps&q="], [/^netflix$/, "https://www.netflix.com/search?q="], [/^shopee$/, "https://shopee.com.br/search?keyword="], [/^kabum$/, "https://www.kabum.com.br/busca/"], [/^(?:x|twitter)$/, "https://x.com/search?q="],
  [/^pinterest$/, "https://br.pinterest.com/search/pins/?q="], [/^ali ?express$/, "https://www.aliexpress.com/wholesale?SearchText="], [/^(?:magalu|magazine luiza)$/, "https://www.magazineluiza.com.br/busca/"], [/^olx$/, "https://www.olx.com.br/brasil?q="],
  [/^linkedin$/, "https://www.linkedin.com/search/results/all/?keywords="], [/^(?:google )?drive$/, "https://drive.google.com/drive/search?q="], [/^gmail$/, "https://mail.google.com/mail/u/0/#search/"], [/^google (?:fotos|photos)$/, "https://photos.google.com/search/"],
  [/^google (?:noticias|news)$/, "https://news.google.com/search?hl=pt-BR&gl=BR&ceid=BR:pt-419&q="], [/^(?:google )?(?:academico|scholar)$/, "https://scholar.google.com/scholar?q="], [/^brainly$/, "https://brainly.com.br/app/ask?q="], [/^stack ?overflow$/, "https://stackoverflow.com/search?q="],
  [/^(?:epic|epic games|epic games store)$/, "https://store.epicgames.com/pt-BR/browse?q="], [/^crunchyroll$/, "https://www.crunchyroll.com/pt-br/search?q="], [/^imdb$/, "https://www.imdb.com/find/?q="], [/^letterboxd$/, "https://letterboxd.com/search/"], [/^letras$/, "https://www.letras.mus.br/?q="],
  [/^pichau$/, "https://www.pichau.com.br/search?q="], [/^tera ?byte$/, "https://www.terabyteshop.com.br/busca?str="], [/^buscape$/, "https://www.buscape.com.br/search?q="], [/^modrinth$/, "https://modrinth.com/mods?q="], [/^curse ?forge$/, "https://www.curseforge.com/minecraft/search?search="],
  [/^(?:facebook )?marketplace$/, "https://www.facebook.com/marketplace/search/?query="], [/^facebook$/, "https://www.facebook.com/search/top/?q="], [/^instagram$/, "https://www.instagram.com/explore/search/keyword/?q="], [/^bing$/, "https://www.bing.com/search?q="], [/^duck ?duck ?go$/, "https://duckduckgo.com/?q="],
];
const buscaEm = (onde: string): string | undefined => { const t = limpo(onde).replace(/^(?:o|a|site d[oa]|app d[oa]) /, ""); return BUSCAS.find(([r]) => r.test(t))?.[1]; };
/**
 * "Pesquisa gatos no YouTube": o endereço já com a resposta, ou null. `anterior`: a parte que veio antes
 * ("abre o YouTube"), que diz onde quando esta não diz. Pura.
 */
export function pesquisaDireta(pedido: string, anterior = ""): { url: string; busca: string; /** Ele disse onde. Senão, a busca do programa aberto vale mais. */ disse: boolean } | null {
  const p = pedido.normalize("NFC").trim().replace(/[.!]+$/, ""), n = p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (n.length !== p.length) return null;
  const m = /^(?:me |pode |lume,? )*(pesquis[ae]r?|procur[ae]r?|busc[ae]r?|busque) (?:por |sobre )?/.exec(n); if (!m) return null;
  // "Pesquisa no Google Imagens foto de gato": o lugar veio antes.
  const cedo = /^n[oa] (.+)$/.exec(n.slice(m[0].length))?.[1].split(" ");
  for (let k = Math.min(3, (cedo?.length ?? 0) - 1); cedo && k > 0; k--) {
    const url = buscaEm(cedo.slice(0, k).join(" ")), inicio = m[0].length + 3 + cedo.slice(0, k).join(" ").length;
    if (url) return pesquisaDireta(`pesquisa ${p.slice(inicio).trim().replace(/^(?:por|sobre) /i, "")} no ${cedo.slice(0, k).join(" ")}`);
  }
  const fim = [...n.matchAll(/ (?:la no|no|na|pelo|pela|do) (?=((?:\p{L}+ ?){1,4})$)/gu)].find((x) => buscaEm(x[1])), onde = fim ?? / (?:no|na|pelo|pela|do|la no) ((?:[\p{L}]+ ?){1,3})$/u.exec(n), ali = fim && buscaEm(fim[1]);
  const antes = /^(?:abr\w*|entr\w*|acess\w*|vai) (?:n?[oa] )?(.+)$/.exec(limpo(anterior))?.[1] ?? "";
  // "Procura" sem dizer onde costuma ser aqui na tela ou nos arquivos dele.
  const base = ali ?? (m[1].startsWith("pesquis") || antes ? (antes ? buscaEm(antes) : onde && !/ (?:do|pela|pelo) /.test(onde[0]) ? undefined : anterior ? undefined : BUSCAS[0][1]) : undefined);
  const busca = p.slice(m[0].length, ali ? onde!.index : undefined).trim().replace(/^["“']|["”']$/g, "").replace(/^(?:um|uma|uns|umas) (?=\S)/i, "");
  if (!base || !busca || busca.length > 120 || /\b(ele|ela|isso|isto|esse|essa|resultado|resposta|arquivo|pasta|documento|e-?mail|conversa|mensagem|tela|pagina|botao|aqui|ness[ea]|nest[ea]|dess[ea])\b/.test(limpo(busca))) return null;
  return { url: base + encodeURIComponent(busca), busca, disse: !!ali };
}

/** O programa da frente tem a própria caixa de busca (a barra de endereço não conta)? Pura. */
export const temBusca = (j: Janela): boolean => j.elementos.some((e) => ["Edit", "ComboBox"].includes(e.tipo) && /pesquis|busc|procur|search/.test(limpo(e.nome)) && !/endereco|address|url/.test(limpo(e.nome)));

const unico = (els: Elemento[], alvo: string): Elemento | null => {
  const iguais = els.filter((e) => limpo(e.nome) === alvo || limpo(semExtensao(e.nome)) === alvo);
  return iguais.length === 1 ? iguais[0] : null; // dois com o mesmo nome: quem decide é o cérebro
};
/** "Clica em exportar" e o botão é "Exportar relatório": vale quando só um tem todas as palavras ditas. */
function quaseIgual(els: Elemento[], alvo: string): Elemento | null {
  const ditas = alvo.split(" ").filter((w) => w.length > 2 && !/^(?:botao|link|icone|opcao|aba|item)$/.test(w)); if (!ditas.length || ditas.join("").length < 4) return null;
  const l = els.filter((e) => e.tipo !== "Text" && e.nome.length < 60 && !e.perto && ditas.every((w) => limpo(e.nome).split(" ").includes(w)));
  return l.length === 1 ? l[0] : null;
}
const clique = (e: Elemento, acao: Passo["acao"], fala: string): Passo => ({ acao, fala, arriscado: false, x: e.x, y: e.y, alvo: e.nome, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } });

/** Os passos prontos e a frase do fim, ou null. `lerArea` lê os ícones da Área de Trabalho. */
export async function atalho(pedido: string, janela: Janela, lerArea: LerArea, programas: string[]): Promise<Atalho | null> {
  const q = entender(pedido);
  if (!q || q.ir && /^volt/.test(limpo(pedido))) return null; // "volta" num botão "Voltar" quem decide é o cérebro
  if (!q.area) {
    // No navegador, sem dizer de quem é, o botão é o da página.
    const zona = zonaDoPedido(pedido), botoes = janela.elementos.filter((e) => !["Edit", "Document"].includes(e.tipo)), daqui = botoes.filter((e) => !e.zona || e.zona === (zona || "pagina"));
    const e = unico(daqui, q.alvo) ?? (zona ? null : unico(botoes, q.alvo)) ?? (q.abrir || q.ir ? null : quaseIgual(daqui, q.alvo));
    const duplo = e && q.abrir && janela.processo === "explorer" && ["ListItem", "DataItem"].includes(e.tipo);
    if (e) return { passos: [clique(e, duplo ? "clicar_duplo" : "clicar", `Vou clicar em ${e.nome}`)], fim: `Cliquei em "${e.nome}".` };
  }
  if (!q.area && !q.abrir) return null;
  return abrir(q.alvo, lerArea, q.area ? [] : programas);
}

/** Abre pelo nome um ícone da Área de Trabalho ou, se não houver, um programa do menu Iniciar. */
export async function abrir(nome: string, lerArea: LerArea, programas: string[]): Promise<Atalho | null> {
  const alvo = limpo(semExtensao(nome));
  const { elementos, coberto } = await lerArea(alvo, unico);
  const icone = unico(elementos, alvo);
  if (icone) return { passos: [
    ...(coberto ? [{ acao: "tecla", tecla: "win+m", fala: "Mostrando a Área de Trabalho", arriscado: false } as Passo] : []),
    clique(icone, "clicar_duplo", `Abrindo ${icone.nome}`)], fim: `Dei dois cliques em "${icone.nome}" na Área de Trabalho.` };
  const p = programas.find((n) => limpo(n) === alvo) ?? acharNome(nome, programas);
  if (p) return { passos: [
    { acao: "tecla", tecla: "win", fala: "Abrindo o menu Iniciar", arriscado: false },
    { acao: "escrever", texto: p, fala: `Procurando ${p}`, arriscado: false },
    { acao: "tecla", tecla: "enter", fala: `Abrindo ${p}`, arriscado: false }], fim: `Mandei abrir "${p}" pelo menu Iniciar.` };
  return null;
}

/** O ícone debaixo do ponto é mesmo o que foi pedido? Evita clicar no vizinho quando o modelo erra a mira. */
export function iconeCerto(nome: string, pedido: string, fala: string): boolean {
  const n = limpo(semExtensao(nome)), t = ` ${limpo(pedido)} ${limpo(fala)} `;
  return !!n && t.includes(` ${n} `);
}
