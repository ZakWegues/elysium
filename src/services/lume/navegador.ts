import { nomeDeSite } from "../../actions/sites";
import { semAcento } from "../texto";
import type { Elemento, Janela } from "./tipos";

/**
 * O navegador e a página são duas coisas (02/01): "o histórico do Chrome" fica no programa, e um cardápio
 * aberto nele também tem um botão "Menu". Aqui ficam o que é de cada um e o que se faz nele pelo teclado,
 * sem foto nem cérebro.
 */
export const NAVEGA = /^(chrome|msedge|firefox|brave|opera|vivaldi|arc|edge|samsung internet)$/i;
const NOMES = "chrome|edge|brave|firefox|opera|vivaldi|navegador|browser";
const PROCESSO: Record<string, string> = { edge: "msedge" };

export interface NoNavegador {
  op: "navegador"; fala: string;
  /** Na ordem: um atalho, ou "texto:" com o que se digita. */
  teclas: string[];
  /** Uma página do próprio navegador ("settings"), aberta numa aba nova. */
  pagina?: "settings" | "extensions" | "settings/help";
  /** O navegador que ele disse, pelo nome do processo. */
  qual?: string;
  /** Sem navegador aberto, vale abrir um. */
  abre?: true;
  /** Ele não disse de quem é: só vale com um navegador na frente, e sem nada com este nome na página. */
  solto?: RegExp;
  /** Só com este site na frente, e sem campo com o cursor: são letras soltas. */
  site?: RegExp;
}

const IR = "(?:(?:abr|entr|acess|mostr|vai|ir|ver|veja|olh|consult|clic|quero|apert|traz|coloc|bot)\\w*(?: (?:ver|abrir|entrar|ir|acessar))?,? )?(?:la )?(?:(?:em|n?[oa]s?|a[os]?|pr[oa]s?|para [oa]s?|d[oa]s?) )?(?:meus?|minhas?|ess[ea]s?)? ?(?:(?:lista|pagina|aba|tela|parte|botao|opcao|gerenciador|menu) d[eoa]s? (?:meus? |minhas? )?)?";
const COISAS: [RegExp, Omit<NoNavegador, "op" | "qual">, /** Precisa dizer que é do navegador. */ boolean?][] = [
  [/^historico(?: de (?:navegacao|pesquisas?|sites|busca))?$/, { teclas: ["ctrl+h"], fala: "Abri o histórico do navegador", abre: true, solto: /^historico/ }],
  [/^(?:downloads?|arquivos baixados|transferencias)$/, { teclas: ["ctrl+j"], fala: "Abri os downloads do navegador", abre: true }, true],
  [/^(?:favoritos|sites (?:salvos|favoritos)|paginas salvas)$/, { teclas: ["ctrl+shift+o"], fala: "Abri os favoritos", abre: true, solto: /^(?:favoritos|salvos)/ }],
  [/^(?:configurac(?:ao|oes)|ajustes|preferencias)$/, { teclas: [], pagina: "settings", fala: "Abri as configurações do navegador", abre: true }, true],
  [/^(?:extens(?:ao|oes)|complementos)$/, { teclas: [], pagina: "extensions", fala: "Abri as extensões do navegador", abre: true, solto: /^extens/ }],
  [/^(?:menu|tres pont(?:os|inhos)|3 pont(?:os|inhos)|mais opcoes|opcoes)$/, { teclas: ["alt+f"], fala: "Abri o menu do navegador" }, true],
  [/^barra de favoritos$/, { teclas: ["ctrl+shift+b"], fala: "Mostrei ou escondi a barra de favoritos" }],
  [/^(?:(?:barra d[eo] )?(?:endereco|url|link))$/, { teclas: ["ctrl+l"], fala: "Pus o cursor na barra de endereço" }, true],
  [/^(?:lista|busca|pesquisa) de abas$/, { teclas: ["ctrl+shift+a"], fala: "Abri a lista de abas" }],
  [/^(?:janela|guia|aba) (?:anonima|privada)|^modo (?:anonimo|privado)$/, { teclas: ["ctrl+shift+n"], fala: "Abri uma janela anônima", abre: true }],
];
const ACOES: [RegExp, Omit<NoNavegador, "op" | "qual">][] = [
  // Abre a janela de limpar, com tudo por conferir: apagar mesmo é com ele.
  [/^(?:limp|apag|exclu|delet)\w* (?:todo )?(?:o |os |a )?(?:meus? |minha )?(?:historico(?: de navegacao)?|cache|cookies|dados de navegacao)(?: todo)?$/, { teclas: ["ctrl+shift+delete"], fala: "Abri a janela de limpar os dados. Confira o que está marcado e aperte para excluir", abre: true }],
  [/^(?:atualiz)\w* (?:o |a )?(?:versao|programa)$/, { teclas: [], pagina: "settings/help", fala: "Abri a tela de atualização do navegador", abre: true }],
  [/^(?:favorit|salv|adicion|coloc|bot|guard)\w*(?: (?:essa|esta|a|esse|este|o|isso))?(?: (?:pagina|site|aba|link))?(?: (?:nos|aos|como|em|no) (?:meus )?favoritos?)$|^favorit\w* (?:essa|esta|a|esse|este|o|isso)(?: (?:pagina|site|aba))?$/, { teclas: ["ctrl+d", "enter"], fala: "Pus a página nos favoritos" }],
  [/^duplic\w* (?:essa |esta |a )?(?:aba|guia|pagina)$/, { teclas: ["ctrl+l", "alt+enter"], fala: "Dupliquei a aba" }],
  [/^copi\w* (?:o )?(?:link|endereco|url)(?: (?:dessa|desta|da|desse|do) (?:pagina|aba|site))?$/, { teclas: ["ctrl+l", "ctrl+c"], fala: "Copiei o link da página" }],
  [/^(?:abr|cri)\w* (?:uma |outra )?(?:nova janela|janela nova)$/, { teclas: ["ctrl+n"], fala: "Abri uma janela nova", abre: true }],
  [/^(?:(?:coloc|bot|deix|pass|poe|ponh)\w* )?(?:o navegador |a pagina |o site |a janela )?(?:em |na |no )?(?:modo )?tela cheia$|^(?:sai|tir)\w* d[aeo] (?:modo )?tela cheia$/, { teclas: ["f11"], fala: "Troquei a tela cheia" }],
  [/^(?:aument|d[ae]|mais)\w*(?: o| um| mais)? zoom$/, { teclas: ["ctrl+mais", "ctrl+mais"], fala: "Aumentei o zoom" }],
  [/^(?:diminu|tir|reduz|abaix|menos)\w*(?: o| um| mais)? zoom$/, { teclas: ["ctrl+menos", "ctrl+menos"], fala: "Diminuí o zoom" }],
  [/^(?:(?:volt|normaliz|restaur|deix|coloc|bot)\w* )?(?:o )?zoom (?:no |ao |em )?(?:normal|padrao|original)$/, { teclas: ["ctrl+0"], fala: "Voltei o zoom para 100%" }],
  [/^(?:volt\w*|vai) (?:pr[ao] |para a )?pagina inicial(?: do navegador)?$/, { teclas: ["alt+home"], fala: "Fui para a página inicial" }],
];
/** No YouTube, com o vídeo na frente, cada coisa é uma letra. */
const YOUTUBE: [RegExp, string, string][] = [
  [/^(?:paus|par|despaus|continu|retom)\w* (?:o |esse |este )?video$|^d[ae]\w* play(?: n[oe]s?[st]?[ea]? ?(?:o )?video)?$/, "k", "Pausei ou continuei o vídeo"],
  [/^(?:(?:coloc|bot|deix|pass|poe|ponh)\w* )?(?:o |esse |este )?video (?:em |na )?tela cheia$/, "f", "Pus o vídeo em tela cheia"],
  [/^(?:mut|silenci)\w* (?:o |esse |este )?video$|^tir\w* o (?:som|mudo) d[oe]s?[st]?e? video$/, "m", "Troquei o som do vídeo"],
  [/^(?:proximo|pul\w* (?:o |esse |este |pro proximo )?) ?video$|^(?:vai |pass\w* )(?:pro|para o) proximo(?: video)?$/, "shift+n", "Fui para o próximo vídeo"],
  [/^(?:avanc|adiant|pul)\w*(?: o video)? (?:uns |mais )?(?:10|dez) segundos(?: (?:d?n?o) video)?$/, "l", "Avancei 10 segundos"],
  [/^(?:volt|retroced)\w*(?: o video)? (?:uns |mais )?(?:10|dez) segundos(?: (?:d?n?o) video)?$/, "j", "Voltei 10 segundos"],
  [/^(?:(?:des)?(?:lig|ativ)|coloc|bot|tir|mostr)\w* (?:a |as )?legendas?(?: d?n?o video)?$/, "c", "Troquei a legenda"],
];
const ACIMA = [110, 125, 150, 175, 200, 250, 300, 400, 500], ABAIXO = [90, 80, 75, 67, 50, 33, 25];

/** Separa "o histórico do meu Chrome" em "o histórico" e o navegador. Pura. */
export function semNavegador(t: string): { resto: string; qual: string | null } {
  const m = new RegExp(`^(.+?) (?:d[oe]|n[oa]|pelo|nesse|desse|neste|deste) (?:meu |nosso )?(?:google |microsoft |mozilla )?(${NOMES})(?: aberto| mesmo)?$`).exec(t);
  return m ? { resto: m[1], qual: m[2] } : { resto: t, qual: null };
}
/** O pedido inteiro é algo do navegador, e não da página? `t` já vem sem acento e sem enfeite. Pura. */
export function comandoDoNavegador(t: string): NoNavegador | null {
  const { resto, qual } = semNavegador(t), disse = qual !== null;
  const pronto = (c: Omit<NoNavegador, "op" | "qual">): NoNavegador => { const { solto, ...r } = c; return { op: "navegador", ...r, ...(disse ? {} : solto ? { solto } : {}), ...(qual && !/navegador|browser/.test(qual) ? { qual: PROCESSO[qual] ?? qual } : {}) }; };
  const coisa = resto.replace(new RegExp(`^${IR}`), "");
  for (const [r, c, soDele] of COISAS) if ((disse || !soDele) && (r.test(coisa) || r.test(resto))) return pronto(c);
  for (const [r, c] of ACOES) if (r.test(resto) && (disse || !c.pagina)) return pronto(c);
  for (const [r, tecla, fala] of YOUTUBE) if (r.test(resto)) return { op: "navegador", teclas: [tecla], fala, site: /\byoutube\b/i };
  const z = /^(?:(?:coloc|bot|deix|mud|poe|ponh)\w* )?(?:o )?zoom (?:em |para |pra |a |no |de )?(\d{2,3}) ?(?:%|por cento)?$/.exec(resto);
  if (z) {
    const n = Number(z[1]), lado = n >= 100 ? ACIMA : ABAIXO, k = n === 100 ? 0 : lado.reduce((m, v, i) => (Math.abs(v - n) < Math.abs(lado[m] - n) ? i : m), 0) + 1;
    return pronto({ teclas: ["ctrl+0", ...Array<string>(k).fill(n > 100 ? "ctrl+mais" : "ctrl+menos")], fala: `Pus o zoom em ${k ? lado[k - 1] : 100}%` });
  }
  const acha = /^(?:procur|ach|encontr|busc|localiz)\w* (?:por |a palavra |o texto |a parte (?:de |d[oa] )?)?["']?(.{2,60}?)["']? (?:n[ae]s?[st]?a|dentro da|aqui na) (?:pagina|aba)$/.exec(resto);
  return acha ? { op: "navegador", teclas: ["ctrl+f", `texto:${acha[1]}`, "enter"], fala: `Procurei "${acha[1]}" na página` } : null;
}

/** No Android não há atalho de teclado: o que é do Chrome está no menu dele. */
const NO_MENU: [RegExp, string][] = [
  [/^historico/, "Histórico"], [/^(?:downloads?|arquivos baixados)$/, "Downloads|Transferências"], [/^(?:favoritos|sites (?:salvos|favoritos))$/, "Favoritos"], [/^(?:configurac(?:ao|oes)|ajustes)$/, "Configurações"],
  [/^(?:guia|aba) (?:anonima|privada)$/, "Nova guia anônima"], [/^(?:guias|abas) recentes$/, "Guias recentes"],
];
/** "O histórico do Chrome", no celular → os toques, na ordem; "|" separa nomes que o mesmo botão pode ter. Pura. */
export function menuNoCelular(pedido: string, naFrente: string): string[] | null {
  const { resto, qual } = semNavegador(semAcento(pedido).trim().replace(/[.!?]+$/, "").replace(/(?:,? (?:ai|agora|por favor|pra mim))+$/, "")), aberto = /^(?:google )?chrome$|android\.chrome/i.test(naFrente);
  if (!qual || !(/chrome/.test(qual) || /navegador|browser/.test(qual) && aberto)) return null;
  const item = NO_MENU.find(([r]) => r.test(resto.replace(new RegExp(`^${IR}`), "")))?.[1];
  return item ? [...(aberto ? [] : ["abrir:Chrome"]), "Mais opções|Personalizar e controlar o Google Chrome|Mais", item] : null;
}

/** O endereço de uma página interna, no navegador dele. Pura. */
export function paginaInterna(processo: string, pagina: NonNullable<NoNavegador["pagina"]>): string {
  const p = processo.toLowerCase();
  if (p === "firefox") return { settings: "about:preferences", extensions: "about:addons", "settings/help": "about:preferences" }[pagina];
  return `${p === "msedge" ? "edge" : p === "arc" ? "chrome" : p}://${pagina}`;
}

export type Zona = "navegador" | "pagina";
/**
 * De quem é cada botão: do navegador (abas, endereço, menu dele) ou da página. Fora de um navegador, ninguém
 * ganha zona. shortcut: vale o lugar na tela, e um balão do navegador aberto sobre a página conta como
 * página; se atrapalhar, maos.cs precisa dizer o dono.
 */
export function porZonas(j: Janela): Janela {
  if (!NAVEGA.test(j.processo)) return j;
  const pagina = j.elementos.filter((e) => e.tipo === "Document").sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (!pagina || pagina.w < 200 || pagina.h < 150) return j;
  const dentro = (e: Elemento) => e.x >= pagina.l && e.x <= pagina.l + pagina.w && e.y >= pagina.t && e.y <= pagina.t + pagina.h;
  return { ...j, elementos: j.elementos.map((e) => ({ ...e, zona: dentro(e) ? "pagina" : "navegador" })) };
}
/** De qual dos dois ele está falando. "" quando não dá para saber. Pura. */
export function zonaDoPedido(pedido: string): Zona | "" {
  const t = semAcento(pedido);
  if (new RegExp(`\\b(?:menu|historico|downloads?|favoritos|extens(?:ao|oes)|configurac(?:ao|oes)|ajustes|opcoes|pont(?:os|inhos)|barra|abas?|guias?|botao|icone)\\b[^,.]{0,25}\\b(?:d[oe]|n[oa]) (?:meu )?(?:google )?(?:${NOMES})\\b`).test(t)) return "navegador";
  return /\b(?:menu|historico|botao|link|opcoes|configurac(?:ao|oes))\b[^,.]{0,20}\b(?:d[oa]|n[oa]|dess[ea]|dest[ea]|ness[ea]) (?:site|pagina|cardapio|loja)\b/.test(t) ? "pagina" : "";
}
const DOS_DOIS = /^(?:menu|menu principal|abrir menu|mais|mais opcoes|opcoes|historico|downloads?|favoritos|configuracoes|ajustes|extensoes)$/;
/** O clique caiu num botão da página quando ele falou do navegador (ou o contrário)? Pura. */
export function zonaErrada(pedido: string, alvo: string, zona: Zona | undefined): boolean {
  const quer = zonaDoPedido(pedido);
  return !!zona && !!quer && zona !== quer && DOS_DOIS.test(semAcento(alvo).trim());
}

// ── Lugares dentro dos sites ───────────────────────────────────────────────────────────────
const LUGARES: Record<string, [RegExp, string, string][]> = {
  "youtube.com": [[/^historico/, "/feed/history", "histórico do YouTube"], [/^inscric(?:ao|oes)/, "/feed/subscriptions", "inscrições do YouTube"], [/^(?:videos )?(?:curtidos|que (?:eu )?curti)/, "/playlist?list=LL", "vídeos curtidos"], [/^(?:assistir|ver) (?:mais tarde|depois)/, "/playlist?list=WL", "Assistir mais tarde"], [/^(?:playlists|biblioteca)/, "/feed/playlists", "playlists do YouTube"], [/^shorts/, "/shorts", "Shorts"], [/^(?:estudio|studio|meu canal)/, "https://studio.youtube.com", "YouTube Studio"]],
  "mail.google.com": [[/^(?:configurac|ajustes)/, "/mail/u/0/#settings/general", "configurações do Gmail"], [/^(?:importantes|e-?mails importantes)/, "/mail/u/0/#imp", "e-mails importantes"], [/^todos os e-?mails/, "/mail/u/0/#all", "todos os e-mails"], [/^(?:enviados|e-?mails enviados)/, "/mail/u/0/#sent", "e-mails enviados"], [/^rascunhos/, "/mail/u/0/#drafts", "rascunhos"], [/^spam/, "/mail/u/0/#spam", "spam"], [/^lixeira/, "/mail/u/0/#trash", "lixeira do Gmail"], [/^(?:favoritos|com estrela|estrelados)/, "/mail/u/0/#starred", "e-mails com estrela"], [/^(?:e-?mail novo|novo e-?mail|escrever)/, "/mail/?view=cm&fs=1", "um e-mail novo"], [/^(?:nao lidos|e-?mails nao lidos)/, "/mail/u/0/#search/is%3Aunread", "e-mails não lidos"]],
  "drive.google.com": [[/^(?:armazenamento|espaco)/, "/drive/quota", "espaço usado no Drive"], [/^recentes/, "/drive/recent", "arquivos recentes do Drive"], [/^compartilhados/, "/drive/shared-with-me", "compartilhados comigo"], [/^lixeira/, "/drive/trash", "lixeira do Drive"], [/^(?:favoritos|com estrela)/, "/drive/starred", "arquivos com estrela"]],
  "classroom.google.com": [[/^(?:calendario|agenda)/, "/u/0/calendar/this-week/course/all", "agenda do Classroom"], [/^(?:pendentes|pendencias|(?:tarefas|atividades) pendentes|o que falta|a fazer|tarefas|atividades)/, "/u/0/a/not-turned-in/all", "pendentes do Classroom"], [/^(?:entregues|concluidas|(?:tarefas|atividades) (?:entregues|feitas|concluidas))/, "/u/0/a/turned-in/all", "atividades entregues"], [/^(?:atrasadas|(?:tarefas|atividades) atrasadas)/, "/u/0/a/missing/all", "atividades atrasadas"]],
  "instagram.com": [[/^(?:direct|mensagens|dms?|conversas)/, "/direct/inbox/", "mensagens do Instagram"], [/^explorar/, "/explore/", "Explorar"], [/^reels/, "/reels/", "Reels"]],
  "x.com": [[/^(?:mensagens|dms?)/, "/messages", "mensagens do X"], [/^notificac/, "/notifications", "notificações do X"], [/^(?:itens )?salvos/, "/i/bookmarks", "itens salvos"], [/^explorar/, "/explore", "Explorar"]],
  "tiktok.com": [[/^mensagens/, "/messages", "mensagens do TikTok"], [/^explorar/, "/explore", "Explorar"], [/^seguindo/, "/following", "Seguindo"]],
  "facebook.com": [[/^marketplace/, "/marketplace", "Marketplace"], [/^grupos/, "/groups", "grupos"], [/^amigos/, "/friends", "amigos"], [/^(?:mensagens|conversas)/, "/messages", "mensagens do Facebook"], [/^notificac/, "/notifications", "notificações do Facebook"]],
  "github.com": [[/^notificac/, "/notifications", "notificações do GitHub"], [/^issues/, "/issues", "issues"], [/^(?:prs?|pull requests?)/, "/pulls", "pull requests"], [/^(?:estrelas|favoritos)/, "/stars", "estrelas do GitHub"], [/^(?:repositorio novo|novo repositorio)/, "/new", "um repositório novo"], [/^(?:configurac|ajustes)/, "/settings/profile", "configurações do GitHub"]],
  "netflix.com": [[/^(?:conta|assinatura|plano)/, "/account", "sua conta da Netflix"], [/^(?:minha )?lista/, "/browse/my-list", "sua lista da Netflix"]],
  "mercadolivre.com.br": [[/^(?:compras|pedidos)/, "https://myaccount.mercadolivre.com.br/my_purchases/list", "suas compras no Mercado Livre"], [/^favoritos/, "https://myaccount.mercadolivre.com.br/bookmarks/list", "favoritos do Mercado Livre"], [/^carrinho/, "/gz/cart", "carrinho do Mercado Livre"], [/^ofertas/, "/ofertas", "ofertas do Mercado Livre"]],
  "amazon.com.br": [[/^ofertas/, "/deals", "ofertas da Amazon"], [/^(?:pedidos|compras)/, "/gp/css/order-history", "seus pedidos na Amazon"], [/^carrinho/, "/gp/cart/view.html", "carrinho da Amazon"], [/^(?:lista de desejos|desejos)/, "/hz/wishlist/ls", "lista de desejos"]],
  "shopee.com.br": [[/^carrinho/, "/cart", "carrinho da Shopee"], [/^(?:compras|pedidos)/, "/user/purchase", "suas compras na Shopee"]],
  "open.spotify.com": [[/^(?:conta|assinatura|plano)/, "https://www.spotify.com/account/overview/", "sua conta do Spotify"], [/^(?:musicas )?curtidas/, "/collection/tracks", "músicas curtidas"]],
  "chess.com": [[/^(?:puzzles?|problemas|taticas)/, "/puzzles", "problemas do Chess.com"], [/^(?:contra o )?(?:computador|bots?)/, "/play/computer", "partida contra o computador"], [/^analise/, "/analysis", "análise do Chess.com"]],
  "twitch.tv": [[/^(?:seguindo|(?:canais|lives) (?:que (?:eu )?sigo|seguid[oa]s))/, "/directory/following", "canais que você segue"]],
  "linkedin.com": [[/^(?:meu )?perfil/, "/in/me/", "seu perfil do LinkedIn"], [/^(?:vagas|empregos)/, "/jobs/", "vagas do LinkedIn"], [/^mensagens/, "/messaging/", "mensagens do LinkedIn"], [/^notificac/, "/notifications/", "notificações do LinkedIn"]],
  "play.google.com": [[/^assinaturas/, "/store/account/subscriptions", "assinaturas da Play Store"], [/^(?:historico|compras|pedidos)/, "/store/account/orderhistory", "compras da Play Store"], [/^jogos/, "/store/games", "jogos da Play Store"]],
  "myaccount.google.com": [[/^seguranca/, "/security", "segurança da conta Google"], [/^(?:dispositivos|aparelhos)/, "/device-activity", "aparelhos com a sua conta Google"], [/^(?:dados|privacidade)/, "/data-and-privacy", "dados e privacidade da conta Google"]],
  "discord.com": [[/^(?:amigos|mensagens|conversas|dms?)/, "/channels/@me", "amigos e conversas do Discord"]],
  "aliexpress.com": [[/^(?:compras|pedidos)/, "https://www.aliexpress.com/p/order/index.html", "seus pedidos no AliExpress"], [/^carrinho/, "https://www.aliexpress.com/p/shoppingcart/index.html", "carrinho do AliExpress"]],
  "reddit.com": [[/^(?:mais )?popular(?:es)?/, "/r/popular/", "populares do Reddit"], [/^notificac/, "/notifications", "notificações do Reddit"]],
  "lichess.org": [[/^(?:puzzles?|problemas)/, "/training", "problemas do Lichess"], [/^analise/, "/analysis", "análise do Lichess"]],
};
/** A Steam e a Epic abrem direto no lugar pelo endereço delas. */
const NO_PC: [RegExp, [RegExp, string, string][]][] = [
  [/^steam$/, [[/^(?:biblioteca|(?:meus )?jogos)/, "steam://open/games", "biblioteca da Steam"], [/^(?:downloads?|transferencias)/, "steam://open/downloads", "downloads da Steam"], [/^(?:amigos|conversas|chat)/, "steam://open/friends", "amigos da Steam"], [/^(?:configurac|ajustes)/, "steam://open/settings", "configurações da Steam"], [/^loja/, "steam://store", "loja da Steam"]]],
  [/^epic(?: ?games?)?(?: store)?$/, [[/^(?:biblioteca|(?:meus )?jogos)/, "com.epicgames.launcher://library", "biblioteca da Epic"], [/^loja/, "com.epicgames.launcher://store", "loja da Epic"]]],
];
/** Lugares de quem também é um app: "abre a Play Store" segue abrindo o app, e só um canto dela vai pelo endereço. */
const CASAS_SO_DAQUI: [RegExp, string][] = [[/^(?:google )?play(?: ?store)?$/, "https://play.google.com"], [/^(?:minha )?conta (?:do )?google$/, "https://myaccount.google.com"], [/^ali ?express$/, "https://aliexpress.com"], [/^discord$/, "https://discord.com"]];
/** O que se cria já no lugar certo. */
const NOVOS: [RegExp, string, string][] = [[/^(?:documento|texto|google docs?)/, "https://docs.new", "um documento novo"], [/^planilha/, "https://sheets.new", "uma planilha nova"], [/^(?:apresentacao|slides?)/, "https://slides.new", "uma apresentação nova"], [/^formulario/, "https://forms.new", "um formulário novo"], [/^(?:reuniao|chamada)/, "https://meet.new", "uma reunião nova"]];

/** "As inscrições do YouTube" → o endereço certo. `anterior`: a parte que veio antes, que pode dizer o site. Pura. */
export function lugarDireto(pedido: string, anterior = "", casaDe: (nome: string) => string | null = () => null, noCelular = false): { url: string; nome: string } | null {
  const t = semAcento(pedido).trim().replace(/[.!?]+$/, "").replace(/^(?:(?:lume|ei|agora|ai|por favor|pode|me|mano)[, ]+)+/, "").replace(/(?: (?:ai|agora|por favor|pra mim))+$/, "");
  if (!t || t.length > 70) return null;
  // "Como eu chego no Parque Ibirapuera": o Maps já com a rota. Chamar carro é outra coisa.
  const rota = /^(?:(?:mostr|trac|ve|v[eê]|abr|faz|calcul)\w* )?(?:a |uma |o )?(?:rota|trajeto|como (?:e que )?(?:eu )?(?:chego|chegar|faco pra chegar|faz pra chegar|vou)|quanto tempo (?:leva|demora|da) (?:daqui )?(?:pra chegar|ate)?) ?(?:daqui )?(?:ate (?:o |a )?|pra |pro |para (?:o |a )?|n[oa] |em |ao? )(.{3,60})$/.exec(t);
  if (rota && !/\b(?:uber|99|taxi|final|pagina|site|tela|configurac\w*|pasta|nivel|chefe|missao)\b/.test(rota[1])) { const onde = rota[1].replace(/ (?:no|pelo) (?:google )?maps$/, ""); return { url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(onde)}`, nome: `a rota até ${onde}` }; }
  const novo = /^(?:cri|abr|comec|inici|faz)\w* (?:um |uma )?(?:(?:nov[oa]) )?(.+?)(?: (?:nov[oa]|em branco))?(?: n[oa] (?:google(?: docs?| drive| planilhas| meet| apresentacoes)?|docs|drive|meet))?$/.exec(t);
  if (novo && /\b(?:nov[oa]|em branco)\b/.test(t) && /\b(?:google|docs|drive|meet|planilhas)\b/.test(t)) { const n = NOVOS.find(([r]) => r.test(novo[1])); if (n) return { url: n[1], nome: n[2] }; }
  const semVerbo = t.replace(new RegExp(`^${IR}`), ""); if (semVerbo === t && !anterior && !/ (?:d[oa]|n[oa]) /.test(t)) return null;
  const partes = [...semVerbo.matchAll(/ (?:d[oae]|n[oae]|pelo) (?:meu |site d[oe] |app d[oe] )?(.+)$/g)], antes = /^(?:abr\w*|entr\w*|acess\w*|vai) (?:n?[oa] )?(.+)$/.exec(semAcento(anterior).trim())?.[1] ?? "";
  const tentativas: [string, string][] = [...partes.map((m): [string, string] => [semVerbo.slice(0, m.index), m[1]]), ...(antes && !partes.length ? [[semVerbo, antes] as [string, string]] : [])];
  for (const [coisa, site] of tentativas) {
    const pc = noCelular ? null : NO_PC.find(([r]) => r.test(site))?.[1].find(([r]) => r.test(coisa)); if (pc) return { url: pc[1], nome: pc[2] };
    const casa = nomeDeSite(site) && casaDe(site) || CASAS_SO_DAQUI.find(([r]) => r.test(site))?.[1]; if (!casa) continue;
    const host = new URL(casa).hostname.replace(/^www\./, ""), l = LUGARES[host]?.find(([r]) => r.test(coisa));
    if (l && coisa.split(" ").length <= 5) return { url: l[1].startsWith("http") ? l[1] : `https://${/^(?:mail|drive|classroom|open|play|myaccount)\./.test(host) || host === "x.com" || host === "discord.com" || host === "github.com" || host === "lichess.org" ? host : `www.${host}`}${l[1]}`, nome: l[2] };
  }
  return null;
}
