import { semAcento } from "../regras";
import type { Janela } from "../tipos";

export type NomeDoJogo = "xadrez" | "damas" | "velha" | "2048" | "sudoku" | "minado" | "termo" | "poker" | "geoguessr";
export interface PedidoDeJogo { jogo: NomeDoJogo; ensinar: boolean; facil: boolean; vezes: number; quieto?: boolean }

const NOMES: [NomeDoJogo, RegExp][] = [["xadrez", /\bxadrez|chess\b|lichess/], ["damas", /\bdamas\b|checkers/], ["velha", /\bvelha\b|tic.?tac/], ["2048", /\b2048\b/], ["sudoku", /\bsudoku\b/],
  ["minado", /\bcampo minado\b|minesweeper/], ["termo", /\btermo\b|\bwordle\b|\bterm\.ooo\b/], ["poker", /\bpoquer\b|\bpoker\b/], ["geoguessr", /\b(geo|open|world|earth|city|street|free)\s?gues+[eo]?r|\bgeotastic\b/]];
export const NOME_DO_JOGO: Record<NomeDoJogo, string> = { xadrez: "xadrez", damas: "damas", velha: "jogo da velha", "2048": "2048", sudoku: "sudoku", minado: "campo minado", termo: "Termo", poker: "pôquer", geoguessr: "GeoGuessr" };
/** O pedido é para jogar? "abre o xadrez" não é. Pura. */
/** Fala do jogo, mas o que ele quer é outra coisa: "faz meu cadastro no GeoGuessr". */
const NAO_E_JOGAR = /\b(cadastr\w*|login|logar|loga|conta|senha|instal\w*|baix\w*|configur\w*|inscrev\w*|assin\w*)\b/;
export function jogoDoPedido(pedido: string): PedidoDeJogo | null {
  const t = semAcento(pedido), jogo = NOMES.find(([, r]) => r.test(t))?.[0];
  if (!jogo || /\b(regra|historia|o que e|quem inventou)\b/.test(t) || NAO_E_JOGAR.test(t)) return null;
  const ensinar = /\b(me )?(ensin|ajud|dic|aconselh|mostr|qual (o |e o )?(melhor )?lance|sem clicar)/.test(t);
  if (!ensinar && !/\b(jog(a|ue|ar|ando)|resolv|ganh|venc|complet|termin|faz|faca|continu|inici|comec|entr\w* (?:em |n)?uma partida|bora|partiu)/.test(t) && !(jogo === "geoguessr" && /\b(marc|clic|cliqu|localiz|chut|palpit|adivinh|descobr|onde)/.test(t))) return null;
  return { ...(/\b(sem (falar|explicar|narrar)|quiet[oa]|calad[oa]|em silencio)\b/.test(t) ? { quieto: true } : {}), jogo, ensinar, facil: /\b(facil|devagar|leve|sem apelar|me deixa ganhar)\b/.test(t), vezes: Math.max(1, Math.min(10, Number(t.match(/\b(\d{1,2}) (partida|rodada|jogo|vez|mao)/)?.[1]) || 1)) };
}

const FALA_DO_JOGO = /\b(jog(a|o|ue|ar|ada|ando)|partida|rodada|lance|palpite|chut\w+|adivinh\w+|no mapa|que (lugar|pais|cidade)|onde (e|fica|estou|sera|foi)|me ajuda aqui)\b/;
/** Pediu sem dizer o nome ("me ajuda nessa partida", "que lugar é esse?"): vale o jogo que está na tela. Pura. */
export function jogoDaTela(pedido: string, titulo: string, url: string): PedidoDeJogo | null {
  if (!falaDeJogo(pedido)) return null;
  // Só o site e o título: o caminho do endereço pode ter qualquer coisa.
  const onde = semAcento(`${titulo} ${/^https?:\/\/([^/]+)/.exec(url)?.[1] ?? ""}`), jogo = NOMES.find(([, r]) => r.test(onde))?.[0];
  return jogo ? jogoDoPedido(`${pedido} ${NOME_DO_JOGO[jogo]}`) ?? jogoDoPedido(`me ajuda: ${pedido} ${NOME_DO_JOGO[jogo]}`) : null;
}
export const falaDeJogo = (pedido: string): boolean => FALA_DO_JOGO.test(semAcento(pedido)) && !NAO_E_JOGAR.test(semAcento(pedido));

/** Já falou de um jogo há pouco e agora diz só "joga aí" ou "inicia uma partida": vale o último citado. Pura. */
export function jogoDaConversa(pedido: string, antes: { texto: string }[]): PedidoDeJogo | null {
  if (!falaDeJogo(pedido)) return null;
  for (const c of [...antes].reverse()) { const jogo = NOMES.find(([, r]) => r.test(semAcento(c.texto)))?.[0]; if (jogo) return jogoDoPedido(`joga ${pedido} ${NOME_DO_JOGO[jogo]}`); }
  return null;
}
const FICHA_DE_MENTIRA = /play money|play chips|free chips|fichas? (?:gratis|de (?:brincadeira|mentira)|fictici\w+)|(?:dinheiro|moedas?) (?:fictici\w+|de (?:mentira|brincadeira))/;
/** Casa de pôquer que também tem mesa a dinheiro, sem nada na tela dizendo que esta é de brincadeira: pergunta antes. Pura. */
export function podeValerDinheiro(j: Pick<Janela, "titulo" | "textos" | "elementos" | "processo">, url: string, pedido: string): boolean {
  const t = semAcento([j.titulo, j.processo, url, ...(j.textos ?? []), ...j.elementos.map((e) => e.nome)].join(" | ")).replace(/\bgg ?poker\b/g, "ggpoker");
  return /pokerstars|888poker|ggpoker|ggnet|partypoker|bodog|betfair|bet365|winamax|suprema/.test(t) && !FICHA_DE_MENTIRA.test(t) && !FICHA_DE_MENTIRA.test(semAcento(pedido));
}
/** Quer jogar sozinho: "pode ser solo", "single player", "contra o computador". Pura. */
export const querSolo = (pedido: string): boolean => /\b(solo|sozinh[oa]|single ?player|um jogador|contra (o |a )?(computador|maquina|bot|robo|ia)|desafio diario|daily|treino|qualquer (partida|uma|jogo)|alguma partida)\b/.test(semAcento(pedido));
/** Onde se joga sozinho em cada site: é o que o cérebro procura no menu. */
export const COMO_SOLO: Partial<Record<NomeDoJogo, string>> = {
  geoguessr: "No GeoGuessr: Single player, depois Classic ou Daily Challenge, e nunca Duels, Battle Royale ou Ranked. No OpenGuessr e no WorldGuessr: Singleplayer ou World.",
  xadrez: "No Chess.com: chess.com/play/computer. No Lichess: Jogar contra o computador (Play with the computer).", poker: "Mesa com fichas de brincadeira (play money), nunca com dinheiro.",
};

/**
 * Partida valendo pontos contra gente é trapaça e derruba a conta dele. Só conta a partida que está
 * mesmo aberta: "Ranked" e "Duels" no menu do site não são uma (24/12). Devolve o motivo, ou "". Pura.
 */
export function naoPodeJogar(jogo: NomeDoJogo, j: Pick<Janela, "titulo" | "textos" | "elementos">, url: string): string {
  const t = semAcento([j.titulo, ...(j.textos ?? []), ...j.elementos.map((e) => e.nome)].join(" | ")), u = url.toLowerCase();
  if (jogo === "poker") {
    if (/(r\$|us\$|€|£)\s?\d|\bdeposit(o|ar)?\b|\bsaque\b|\bcash ?out\b|dinheiro real|real money/.test(t)) return "Aparece dinheiro de verdade nesta mesa. Pôquer eu só jogo com fichas de mentira.";
  }
  const casa = /^https?:\/\/([^/?#]+)(\/[^?#]*)?/.exec(u), site = casa?.[1] ?? "", caminho = casa?.[2] ?? "/";
  // O endereço de uma partida tem o código dela: /duels/6f1c…, /game/live/123, lichess.org/AbCd1234.
  const disputa = /\/(?:[a-z]+-)?(?:duels?|battle-royale(?:-[a-z]+)?|ranked[a-z-]*)\/(?=[\w-]*\d)[\w-]{6,}/.test(caminho) || (site.endsWith("chess.com") && /^\/(?:game\/(?:live\/)?\d{5,}|live\b|play\/online)/.test(caminho));
  const partida = site.endsWith("lichess.org") ? /^\/[a-z0-9]{8,12}(\/(white|black))?$/i.test(caminho) : !site || /\/(game|match|play|partida)s?\/(?=[\w-]*\d)[\w-]{6,}/.test(caminho);
  const lido = semAcento([j.titulo, ...(j.textos ?? [])].join(" | "));
  if ((disputa || (partida && /\b(ranked (match|game|duel)|valendo (pontos|ranking)|partida ranqueada|rated|classificatoria)\b/.test(lido))) && !/\b(unrated|amistos|sem valer|casual)/.test(t)) return VALE_PONTOS;
  return "";
}

export const VALE_PONTOS = "A partida aberta vale pontos contra outra pessoa, e jogar por você nela pode banir a sua conta. Quando ela acabar, eu começo uma sozinho ou contra o computador.";

/** Jogo sem regra própria (paciência e outros): o que dizer ao cérebro para tentar, ou "" se não é jogo. Pura. */
export function dicaDeJogo(pedido: string): string {
  const t = pedido.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (jogoDoPedido(pedido) || !/\bjog(?:a|ar|ue|uem) (?!fora|no lixo|isso|esse arquivo|na lixeira)/.test(t)) return "";
  const cartas = /paciencia|solitaire|klondike|freecell|spider/.test(t) ? " Na paciência, dois cliques numa carta a mandam para a base; clique no monte quando não houver lance." : "";
  return `. É um jogo: leia as regras e a situação na tela e faça um lance por vez, sozinho ou contra o computador, nunca com dinheiro de verdade nem em partida ranqueada.${cartas} Conclua quando a partida acabar`;
}

/**
 * Não consegui ler o tabuleiro que ele deixou aberto: começar outra partida, noutra aba, estragaria a dele.
 * Vale no tabuleiro de análise e quando a nossa partida parou no meio há pouco, a não ser que ele peça uma nova. Pura.
 */
export function naoAbraOutra(jogo: NomeDoJogo, titulo: string, pedeNova: boolean, ultima: { jogo: NomeDoJogo; em: number } | null, agora = Date.now()): boolean {
  if (pedeNova || (jogo !== "xadrez" && jogo !== "damas")) return false;
  return /\b(analys\w*|analis\w*|estudo|study|editor)\b/.test(semAcento(titulo).toLowerCase()) || !!ultima && ultima.jogo === jogo && agora - ultima.em < 20 * 60_000;
}
