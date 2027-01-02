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
/** O menu de todo jogo também tem isto: "abre as configurações", com o jogo na frente, é a dele. */
const NOME_DE_MENU = /^(?:configuracoes|ajustes|loja|microsoft store|mapas?|ajuda|jogos|notas|camera|contatos|mensagens|musica)$/;
const AJUSTE_DE_JOGO = /\b(som|audio|volume|video|tela|graficos?|mouse|teclado|controles?|idioma|sensibilidade|legendas?|brilho)\b/;
const colado = (t: string): string => semAcento(t).replace(/[^a-z0-9]/g, "");

/** O pedido é sobre outra coisa que não o jogo da frente? Na dúvida, "isso aqui" é o que está na tela. Pura. */
export function pedeOutraCoisa(pedido: string, j: JanelaCheia, nomes: readonly string[]): boolean {
  const t = semAcento(pedido), g = gestoDeJanela(pedido), deste = colado(`${j.processo} ${j.titulo}`), meu = (nome: string) => colado(nome).length > 2 && deste.includes(colado(nome));
  const outros = nomes.filter((n) => !meu(n) && !NOME_DE_MENU.test(semAcento(n))), citado = programaCitado(pedido, outros);
  if (g) {
    const alvo = "alvo" in g ? g.alvo : "";
    // "Desce", "fecha o aviso" e "fecha a loja" são do menu; janela é o próprio jogo ou outro programa.
    return g.op !== "tecla" && g.op !== "esperar" && (!alvo || alvo === "jogo" || meu(alvo) || !!siteConhecido(alvo) || !!acharNome(alvo, outros));
  }
  if (pesquisaDireta(pedido)?.disse || /\b(?:no|na|do) (?:youtube|google|internet|navegador|chrome)\b/.test(t)) return true;
  if (/\b(?:sa[ia]r?|fech\w*|minimiz\w*) d?o jogo\b.*\b(?:abr|entr|vai|volt)/.test(t)) return true;
  if (citado && !COISA_DE_JOGO.test(t)) return true;
  if (COISA_DE_JOGO.test(t) || /\b[dn](?:o|esse|este) jogo\b/.test(t)) return false;
  if (/\b(computador|windows|area de trabalho|pasta|arquivo|navegador)\b/.test(t)) return true;
  const alvo = entender(pedido.split(/,| e /)[0])?.alvo ?? "";
  if (AJUSTE_DE_JOGO.test(semAcento(alvo))) return false;
  return !!alvo && !meu(alvo) && (!!siteConhecido(alvo) || !!acharNome(alvo, outros) || !!paginaDeAjustes(alvo) || !!pastaComum(alvo));
}

/** "Equipa a skin do Thor e depois abre o Discord": o que é do menu vai junto, o resto fica separado. Pura. */
export function partesNoJogo(pedido: string, partes: readonly string[], fora: (parte: string) => boolean): string[] {
  if (!partes.some(fora)) return [pedido];
  const l: { t: string; fora: boolean }[] = [];
  for (const t of partes) { const f = fora(t), a = l.at(-1); if (a && !f && !a.fora) a.t += ` e ${t}`; else l.push({ t, fora: f }); }
  return l.map((x) => x.t);
}

/** Ele mandou minimizar ou fechar o próprio jogo: já é a resposta, não precisa perguntar de novo. Pura. */
export function mandouTirar(pedido: string, j: JanelaCheia): boolean {
  const g = gestoDeJanela(pedido);
  return !!g && (g.op === "minimizar" || g.op === "minimizar_tudo" || (g.op === "fechar" && (g.alvo === "jogo" || (colado(g.alvo).length > 2 && colado(`${j.processo} ${j.titulo}`).includes(colado(g.alvo))))));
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
    ...(/fortnite/i.test(`${j.processo} ${j.titulo}`) ? ["- No Fortnite: Vestiário, no alto, mostra o que está equipado. Clique no quadro do que vai trocar (traje, mochila, picareta, planador, gesto), procure na lista (há uma lupa de busca), clique no item que apareceu e confirme em Equipar ou Salvar, se aparecer. Com a lista já aberta, não clique no quadro de novo. Só está equipado quando o quadro mostra o item novo. O modo de jogo (solo, duplas, zero construção) se escolhe em Jogar, no botão que troca o modo; trocar o modo não é entrar na partida. As configurações ficam no menu do canto, no alto."] : []),
  ].join("\n");
}

const CONFIRMA = /\b(equipar|salvar|confirmar|aplicar|equip|save|apply)\b/;
/** "botão amarelo 'EQUIPAR' no canto" → "equipar"; "" se não é botão de confirmar. Pura. */
export const botaoDeConfirmar = (alvo: string): string => CONFIRMA.exec(semAcento(alvo))?.[1] ?? "";
/** A foto não vira lista de botões: o que o último passo quer dizer vai escrito, para ele não repetir o clique. Pura. */
export function depoisNaCena(alvo: string, escreveu: boolean, ja: boolean): string {
  const t = semAcento(alvo);
  if (escreveu) return " → escrito. NÃO clique na busca nem no quadro de novo: clique no RESULTADO que apareceu na lista";
  if (/\b(busc\w*|lupa|pesquis\w*|search|filtr\w*)\b/.test(t)) return " → a busca está pronta, mesmo sem a tela mudar. O próximo passo é a ação escrever, com a palavra principal";
  if (botaoDeConfirmar(alvo)) return " → já confirmado: um clique basta, mesmo que o botão continue na tela. Se era o último item do pedido, conclua";
  return ja ? ` → você JÁ tinha clicado em "${alvo}" antes, então isso já está aberto. O próximo passo é OUTRO: o item que o pedido quer, na lista, ou o botão de confirmar` : " → confira na foto se funcionou";
}

/**
 * Buscou "Thor" e ia clicar no que já tinha clicado, ou em outra coisa antes de olhar o resultado: o que
 * falta é o resultado da busca. Devolve o alvo certo, ou "" se o clique já é nele, se não houve busca ou
 * se o resultado já foi clicado. Pura.
 */
export function resultadoDaBusca(alvo: string, passos: string[], pedido = ""): string {
  const i = passos.map((p) => /^escrevi ".*" → escrito\./.test(p)).lastIndexOf(true), buscou = /^escrevi "(.+?)" →/.exec(passos[i] ?? "")?.[1];
  // Escreveu direto na busca, sem clicar nela antes: o nome está no pedido de equipar, então não é conversa.
  if (!buscou || !(/ → a busca está pronta/.test(passos[i - 1] ?? "") || POR_NO_CORPO.test(semAcento(pedido)) && semAcento(pedido).includes(semAcento(buscou)))) return "";
  const certo = `o quadro escrito "${buscou}" na lista de resultados, não o campo de busca`, foi = (t: string, onde: string[]) => onde.some((p) => p.includes(`"${t}"`));
  const logoDepois = i === passos.length - 1 && !botaoDeConfirmar(alvo) && !semAcento(alvo).includes(semAcento(buscou));
  return (logoDepois || foi(alvo, passos.slice(0, i))) && !foi(certo, passos.slice(i)) ? certo : "";
}

const POR_NO_CORPO = /\b(?:equip|vest(?:e|i|ir)\b|coloc|bot[ae]|troc|us[ae]\b|selecion|escolh)/;
/** Esse clique já foi repetido, e a repetição não levou a nada. Pura. */
export const jaRepetiu = (alvo: string, passos: string[]): boolean => passos.some((p) => p.startsWith(`clicar em "${alvo}" → você JÁ`) || p.startsWith(`não cliquei de novo em "${alvo}"`));

/** "Equipa o Thor", o Thor já foi escolhido e ele ia clicar no Thor de novo: falta o botão que confirma. Pura. */
export function faltaConfirmar(alvo: string, passos: string[], pedido: string): string {
  const p = semAcento(pedido), t = semAcento(alvo);
  if (!POR_NO_CORPO.test(p) || !jaRepetiu(alvo, passos)) return "";
  const palavras = p.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(?:skin|traje|item|para|pra|minha|meu|uma|que|equip\w*|vestiario|vestuario|entra|abre)$/.test(w));
  const i = passos.map((x) => x.startsWith(`clicar em "${alvo}"`)).indexOf(true);
  return palavras.some((w) => new RegExp(`\\b${w}\\b`).test(t)) && !passos.slice(i).some((x) => / → já confirmado/.test(x)) ? 'o botão de confirmar a escolha, escrito "EQUIPAR", "SALVAR" ou "SELECIONAR"' : "";
}

/** "Equipa o Thor" e ele quer concluir depois de mexer no menu, sem nunca ter clicado em Equipar ou Salvar. Pura. */
export const semConfirmar = (passos: string[], pedido: string): boolean => POR_NO_CORPO.test(semAcento(pedido)) && passos.some((x) => /^clicar em "/.test(x)) && !passos.some((x) => / → já confirmado/.test(x));

/** Gastar moeda do jogo sempre passa por ele. Pura. */
export const gastaNoJogo = (nome: string): string => (/\b(compr\w*|adquir\w*|v-?bucks|presente(?:ar)?|purchase|buy|gift|desbloquear|unlock)\b/.test(semAcento(nome)) ? `Clicar em "${nome.slice(0, 80)}", que pode gastar moeda do jogo` : "");
