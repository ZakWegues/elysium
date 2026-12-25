import { acharNome } from "../acharApp";
import { siteConhecido } from "../../actions/sites";
import { DE_VIDEO, NAO_E_JOGO } from "../modoJogo";
import { gestoDeJanela, paginaDeAjustes, pastaComum } from "./janelas";
import { entender, pesquisaDireta } from "./rapido";
import { programaCitado } from "./programas";
import { semAcento } from "./regras";

/**
 * Um jogo em tela cheia na frente (24/12). O Lume mexe nos menus dele quando o pedido é sobre o jogo;
 * numa partida em andamento não toca em nada; e pergunta antes de tirar o jogo da frente.
 */
export interface JanelaCheia { cobre: boolean; processo: string; titulo: string; /** O jogo escondeu o cursor: quase sempre é partida. */ preso: boolean }

/** Navegador e vídeo em tela cheia não são jogo. Pura. */
export const ehJogoAberto = (j: JanelaCheia | null | undefined): j is JanelaCheia => !!j && j.cobre && !!j.processo && !NAO_E_JOGO.test(j.processo) && !DE_VIDEO.test(j.processo);

const COISA_DE_JOGO = /\b(no jogo|na partida|vesti?ario|vestuario|vestir|skins?|traje|picareta|mochila|asa delta|gestos?|emotes?|dancinha|lobby|saguao|esquadrao|squad|duplas?|trios?|passe|v-?bucks|missoes|loja|inventario|personagem|menu|equip\w*)\b/;
const colado = (t: string): string => semAcento(t).replace(/[^a-z0-9]/g, "");

/** O pedido é sobre outra coisa que não o jogo da frente? Na dúvida, "isso aqui" é o que está na tela. Pura. */
export function pedeOutraCoisa(pedido: string, j: JanelaCheia, nomes: readonly string[]): boolean {
  if (gestoDeJanela(pedido)) return true;
  const t = semAcento(pedido), deste = colado(`${j.processo} ${j.titulo}`), meu = (nome: string) => colado(nome).length > 2 && deste.includes(colado(nome));
  const outros = nomes.filter((n) => !meu(n)), citado = programaCitado(pedido, outros);
  if (citado && !COISA_DE_JOGO.test(t)) return true;
  if (COISA_DE_JOGO.test(t)) return false;
  if (pesquisaDireta(pedido)?.disse || /\b(computador|windows|area de trabalho|pasta|arquivo|navegador)\b/.test(t)) return true;
  const alvo = entender(pedido.split(/,| e /)[0])?.alvo ?? "";
  return !!alvo && !meu(alvo) && (!!siteConhecido(alvo) || !!acharNome(alvo, outros) || !!paginaDeAjustes(alvo) || !!pastaComum(alvo));
}

/** O que o cérebro precisa saber para mexer no menu de um jogo. Pura. */
export function dicaNoJogo(j: JanelaCheia): string {
  return [
    `Há um jogo em tela cheia na frente: ${j.titulo || j.processo}. O pedido é para fazer DENTRO dele, pelos menus; não abra nem procure outro programa.`,
    `- Se a foto mostra uma partida em andamento (mira, vida, minimapa, personagem sendo controlado), NÃO clique nem aperte nada: conclua dizendo que você só mexe nos menus e que ele peça de novo no saguão.${j.preso ? " O jogo escondeu o cursor, o que quase sempre é partida em andamento: olhe com atenção." : ""}`,
    "- O jogo não entrega a lista de controles: use id null e descreva em \"alvo\" o que clicar, com o texto do botão, a cor e o lugar.",
    "- Mande um passo por vez e olhe a foto nova. O cenário se mexe sozinho, então só a foto diz se funcionou.",
    "- O pedido é falado e pode vir com o nome meio errado (\"vestuário\" é Vestiário). Numa lista grande, use a busca ou o filtro do jogo e escreva só a palavra principal; sem busca, role com o cursor em cima da lista. \"esc\" volta um menu.",
    "- Não entre em partida, não compre e não gaste moeda do jogo se o pedido não disser isso. Se ele não tem o item, conclua e diga.",
    ...(/fortnite/i.test(`${j.processo} ${j.titulo}`) ? ["- No Fortnite: Vestiário, no alto, mostra o que está equipado. Clique no quadro do traje, procure a skin na lista (há uma lupa de busca), clique nela e confirme em Equipar ou Salvar, se aparecer."] : []),
  ].join("\n");
}

/** Gastar moeda do jogo sempre passa por ele. Pura. */
export const gastaNoJogo = (nome: string): string => (/\b(compr\w*|adquir\w*|v-?bucks|presente(?:ar)?|purchase|buy|gift|desbloquear|unlock)\b/.test(semAcento(nome)) ? `Clicar em "${nome.slice(0, 80)}", que pode gastar moeda do jogo` : "");
