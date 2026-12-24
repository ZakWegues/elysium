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
  if (!ensinar && !/\b(jog(a|ue|ar|ando)|resolv|ganh|venc|complet|termin|faz|faca|continu)/.test(t) && !(jogo === "geoguessr" && /\b(marc|clic|cliqu|localiz|chut|palpit|adivinh|descobr|onde)/.test(t))) return null;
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

/** Partida valendo pontos contra gente é trapaça e derruba a conta dele. Devolve o motivo, ou "". Pura. */
export function naoPodeJogar(jogo: NomeDoJogo, j: Pick<Janela, "titulo" | "textos" | "elementos">, url: string): string {
  const t = semAcento([j.titulo, ...(j.textos ?? []), ...j.elementos.map((e) => e.nome)].join(" | ")), u = url.toLowerCase();
  if (jogo === "poker") {
    if (/pokerstars|888poker|ggpoker|partypoker|bodog|betfair|bet365|winamax|suprema/.test(u + t) && !/play money|fichas? (gratis|de brincadeira)|dinheiro (ficticio|de mentira)/.test(t)) return "Pôquer eu só jogo com fichas de mentira, e aqui pode valer dinheiro.";
    if (/(r\$|us\$|€|£)\s?\d|\bdeposit(o|ar)?\b|\bsaque\b|\bcash ?out\b|dinheiro real|real money/.test(t)) return "Aparece dinheiro de verdade nesta mesa. Pôquer eu só jogo com fichas de mentira.";
  }
  // A página inicial fala de partidas valendo pontos sem nenhuma estar aberta.
  if (/^https?:\/\/[^/]+\/?([#?].*)?$/.test(u)) return "";
  if (/duels|battle-royale|ranked/.test(u) || /\b(ranked|valendo (pontos|ranking)|ranqueada|rated|classificatoria)\b/.test(t) || /chess\.com\/(play\/online|game\/live|live)/.test(u)) {
    if (!/\b(unrated|amistos|sem valer|casual)/.test(t)) return "Essa partida vale pontos contra outra pessoa. Isso é trapaça e o site pode banir a sua conta. Jogo contra o computador, sozinho ou com amigo que sabe.";
  }
  return "";
}

/** Jogo sem regra própria (paciência e outros): o que dizer ao cérebro para tentar, ou "" se não é jogo. Pura. */
export function dicaDeJogo(pedido: string): string {
  const t = pedido.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (jogoDoPedido(pedido) || !/\bjog(?:a|ar|ue|uem) (?!fora|no lixo|isso|esse arquivo|na lixeira)/.test(t)) return "";
  const cartas = /paciencia|solitaire|klondike|freecell|spider/.test(t) ? " Na paciência, dois cliques numa carta a mandam para a base; clique no monte quando não houver lance." : "";
  return `. É um jogo: leia as regras e a situação na tela e faça um lance por vez, sozinho ou contra o computador, nunca com dinheiro de verdade nem em partida ranqueada.${cartas} Conclua quando a partida acabar`;
}
