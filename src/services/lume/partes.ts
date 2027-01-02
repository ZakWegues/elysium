import { siteConhecido } from "../../actions/sites";
import { acharNome } from "../acharApp";
import { contaDe, continuaConta } from "./conta";
import { loginDe } from "./login";
import { opcoesDaResposta } from "../respostasRapidas";
import { semAcento } from "../texto";
import { falaDeJogo, jogoDoPedido } from "./jogos/pedido";
import { pedidoDeArquivo } from "./arquivos";
import { enxugar } from "./fala";
import { pesquisaDireta } from "./rapido";
import type { Fim } from "./tipos";

/**
 * Pedido com várias coisas (24/12): "abre a calculadora, as notas e o navegador" esquecia uma no meio e
 * dizia que terminou. Aqui o pedido vira uma lista, cada parte é feita e conferida sozinha, e o fim conta
 * o que deu e o que não deu.
 */
export interface Divisao { partes: string[]; /** "mas não envia": vale para todas. */ restricao: string; /** A reclamação que veio antes do pedido. Não é passo: explica o resto. */ contou?: string }

/** Ordem de uma palavra só: "salva, minimiza e fecha". */
const SOZINHO = /^(?:maximiz|minimiz|fech|instal|baix|volt|resum|salv|imprim|esvazi|copi|col|paus|traduz|desc|sob)\w*$/;
export const VERBO = new RegExp(/^(?:(?:me|voce|pode|vai|ja|la|tambem|agora|so) )*(desc[ou]br(?:[ae]|ir)|dizer|fazer|ler|ver|traduzir|imprimir|extra[ie]|descompact[ae]|dezip[ae]|curt[ae]|corrig[ei]|abr[aei]r?|entr[ae]r?|acess[ae]r?|volt[ae]r?|v[ae]i? (?:em|na|no|nas|nos|ate|pra|pras|pro|pros|para)|cri[ae]r?|mov[ea]|arrast[ae]|renomei[ae]|organiz[ae]|preench[ea]|clic[ae]|clique|apert[ae]|selecion[ae]|escolh[ea]|marc[ae]|desmarc[ae]|rol[ae]|desc[ea] (?:a|ate)|fech[ae]|maximiz[ae]|minimiz[ae]|escrev[ea]|digit[ae]|anot[ae]|copi[ae]|col[ae]|apag[ae]|exclu[ia]|baix[ae]|envi[ae]|mand[ae]|respond[ea]|lig[ae]|deslig[ae]|ativ[ae]|desativ[ae]|export[ae]|salv[ae]|troc[ae]|mud[ae]|jog[ae]|procur[ae]|pesquis[ae]|busc[ae]|coloc[ae]|bot[ae]|poe|toc[ae]|aument[ae]|abaix[ae]|diminu[ia]|paus[ae]|faz|faca|v[ae]?e|vej[ao]|olh[ae]|le|leia|diz|diga|fal[ae]|cont[ae]|mostr[ae]|calcul[ae]|som[ae]|curt[ae]|coment[ae]|trac[ae]|filtr[ae]|adicion[ae]|inclu[ia]|tir[ae]|pass[ae]|pul[ae]|bloquei[ae]|tranc[ae]|mut[ae]|desmut[ae]|silenci[ae]|lembr[ae]|cancel[ae]|confirm[ae]|instal[ae]|comec[ae]|inici[ae]|compartilh[ae]|traduz|esper[ae]|aguard[ae]|orden[ae]|classific[ae]|compar[ae]|resum[ae]|explic[ae]|limp[ae]|desenh[ae]|pint[ae]|edit[ae]|esvazi[ae]|imprim[ae]|assist[ae]|execut[ae]|coloque|toque|marque|busque|jogue|troque|ligue|desligue|explique|da (?:play|enter|ok)):? \S/.source.replace(/\[([a-z]+)\](?=[|)])/g, "[$1]r?")); // "fecha", "feche" e "fechar"
const ABRIR = /^(?:(?:mano|cara|ei|o|lume|por favor|pode|agora|tambem|voce),? )*(?:abr[aei]r?|abre ai|acess[ae]r?) /;
/** "Fecha o Discord e o Paint": a lista vale para estes também. */
const EM_LISTA = /^(?:(?:lume|agora|pode|por favor),? )*(fech\w*|minimiz\w*|maximiz\w*) /;
export const ESCREVER = /^(?:me )?(?:escrev|digit|anot|mand|respond|envi)/;
const FIM_DO_TEXTO = /^(?:mand|envi|confirm|public|post)|^salv\w* (?!e |depois |ai )/;
const NEGA = /^(?:mas )?(?:so )?(?:nao|sem) /;
const LIGA = "e|mas|ai|dai|entao|depois|dps|em seguida|por fim|por ultimo|no final|tambem";
/** O que separa duas ordens. O grupo diz a força: pontuação e "depois" separam sempre; vírgula e "e", só antes de outra ordem. */
const SEPARA = new RegExp(`(?:\\s*[.;,]|\\s(?:${LIGA})(?=[\\s,]))(?:\\s*,)?(?:\\s+(?:${LIGA}|disso|agora|ja|mas)(?=[\\s,]),?)*\\s+`, "g");
const FORTE = /[.;]|\b(ai|dai|entao|depois|dps|em seguida|por fim|por ultimo|no final)\b/;
const RECADO = new RegExp(`^(?:ah?,? )?(?:e|aproveita(?: e)?|agora|ai|dai|depois|tambem|quando (?:acabar|terminar)|assim que (?:acabar|terminar)|por ultimo|no final)(?: (?:${LIGA}|disso))*,? `);

const ENCHE = new RegExp(`^(?:(?:mano|cara|ei|o|lume|por favor|pfv|primeiro|primeiramente|antes de tudo|agora|entao|bom|voce|vc|pode|poderia|consegue|da pra|(?:eu )?(?:quero|queria|preciso|gostaria)(?: que)?(?: voce| vc)?),? )+(?=${VERBO.source.slice(1)})`);
const SOBRA = /(?:,? (?:pra mim|para mim|por favor|pfv|tudo junto|todos juntos|ao mesmo tempo|de uma vez|rapidinho|tambem))+[?!.]*$/;
/** Nomes que todo mundo usa, mesmo fora da lista de programas (no celular ela chega depois). */
const COMUM = /^(?:(?:google )?chrome|(?:microsoft )?edge|firefox|brave|opera(?: gx)?|vlc|obs|fortnite|roblox|minecraft|valorant|epic(?: games)?|vs ?code|gerenciador de tarefas|navegador|discord|telegram|word|excel|power ?point|calculadora|camera|galeria|configuracoes|ajustes|waze|play store|steam|paint|notas|bloco de notas|explorador|g1|twitter|calendario|relogio|gravador)$/;
/**
 * Falado, o pedido vem sem vírgula: "abre o chrome entra no gmail", "manda oi pro João não envia". Põe a
 * vírgula onde uma ordem acaba e a outra começa. Só depois de um nome que ele conhece. Pura.
 */
function pontuar(p: string, ehNome: (nome: string) => boolean): string {
  const conhece = (nome: string) => !/ (?:e|ai|mas|depois)$/.test(nome) && ehNome(nome);
  let n = semAcento(p); if (n.length !== p.length || /["“”]/.test(p)) return p;
  for (const m of [...n.matchAll(/(?:^|[,;.] ?| e | depois | ai )(?:abr\w*|acess\w*|entr\w*|vai|volt\w*|fech\w*) (?:em |n[oa] |pr[oa] |o |a )?/g)].reverse()) {
    const de = m.index + m[0].length, palavras = n.slice(de).split(" ");
    for (let k = Math.min(3, palavras.length - 1); k > 0; k--) {
      const nome = palavras.slice(0, k).join(" "), ate = de + nome.length;
      if (conhece(nome) && VERBO.test(n.slice(ate + 1))) { p = `${p.slice(0, ate)},${p.slice(ate)}`; break; }
    }
  }
  // "Fecha a calculadora minimiza o Paint": outra ordem logo depois de um nome, sem nada no meio.
  n = semAcento(p);
  if (/^(?:abr|fech|minimiz|maximiz)/.test(n)) for (const m of [...n.matchAll(/ (?:o|a) (?=\S)/g)].reverse()) {
    if (/(?:^|[ ,])(?:escrev|digit|anot|mand|respond|envi)/.test(n.slice(0, m.index))) continue;
    const de = m.index + m[0].length, palavras = n.slice(de).split(" ");
    for (let k = Math.min(3, palavras.length - 1); k > 0; k--) { const nome = palavras.slice(0, k).join(" "), ate = de + nome.length; if (conhece(nome) && VERBO.test(n.slice(ate + 1))) { p = `${p.slice(0, ate)},${p.slice(ate)}`; break; } }
  }
  n = semAcento(p);
  const nega = /(?<!\b(?:que|el[ea]s?|eu|quem|voce|se|isso|mas|e|[,;.])) nao (?:envi|public|post)\w*[.!]?$/.exec(n);
  return nega && /(?:^| )(?:escrev|digit|mand|respond|coment)/.test(n.slice(0, nega.index)) ? `${p.slice(0, nega.index)},${p.slice(nega.index)}` : p;
}

const MEXER = "((?:abr|entr|acess|clic|apert|toc|fech|minimiz|maximiz|instal)\\w*)(?: ai)?", HESITA = "(?:,? (?:e|eh|hum|ahn?|tipo|sei la|como (?:e )?que (?:e|chama)(?: mesmo)?|la|ai|chamad[oa]))*";
/** "Abre o negócio, a Play Store": o nome que faltou vem logo depois. "Abre o app, o Spotify" só com a vírgula. */
const PROCURANDO = new RegExp(`(^|, | e | depois )${MEXER} (?:em |n?(?:[oa]|uma?|aquel[ea]|ess[ea]) )(?:(?:negoci(?:o|nho)|cois(?:a|inha|o)|trem|treco|troco|bagulho|parada|paradinha|esquema)${HESITA}(?:,|\\.{2,})?|(?:app|aplicativo|programa|site|jogo)${HESITA},) (?:\\2 )?(?=n?[oa]s? \\S)`);
/** "Abre o, a Play Store", "abre, abre a Play Store": começou e recomeçou. */
const RECOMECOU = new RegExp(`(^|, | e | depois )${MEXER}(?: n?[oa])?(?:\\.{2,}|,)(?: (?:e|eh|hum|ahn?)[,.]*)* (?:\\2 )?(?=n?[oa]s? \\S)`);
/** O que ele contou antes de pedir: "eu tava vendo um vídeo, abre a Play Store". Não é passo. */
const CONTOU = /^(?:(?:mano|cara|entao|olha|tipo|ah|oh?),? )*(?:eu (?:to|tava|estou|estava|tinha|vi|falei|achei|acho|fui|ia|recebi|nao (?:sei|consigo|entendi|to|tava))|a gente|hoje|ontem) [^,.;]{3,90}/;

/** Tira da fala o que é só procurar a palavra ou contar o caso antes do pedido. Pura. */
function semRodeio(p: string): string {
  let n = semAcento(p); if (n.length !== p.length) return p;
  for (const r of [PROCURANDO, RECOMECOU]) {
    const m = r.exec(n); if (!m || ESCREVER.test(n.slice(0, m.index))) continue;
    p = `${p.slice(0, m.index + m[1].length + m[2].length)} ${p.slice(m.index + m[0].length)}`; n = semAcento(p);
  }
  const c = CONTOU.exec(n), pede = c && /^[,.;] (?:(?:ai|entao|agora|por favor|me),? )*(?=(?:abr|fech|minimiz|maximiz)\w* \S)/.exec(n.slice(c[0].length));
  // Falou "ele" ou "isso": o que contou antes diz quem é, então fica.
  return c && pede && !/\b(?:el[ea]s?|iss[oa]|ess[ea]s?|nel[ea]|la)\b/.test(n.slice(c[0].length)) ? p.slice(c[0].length + pede[0].length) : p;
}

/** Corrigiu na própria fala: "abre o Discord, quer dizer, o WhatsApp", "abre o YouTube, não, abre a Twitch". Vale o último. Pura. */
export function corrigirFala(p: string): string {
  if (/["“”]/.test(p)) return p; p = semRodeio(p);
  const n = semAcento(p); if (n.length !== p.length) return p;
  const m = /,? (?:nao,? )*(?:quer dizer|ou melhor|digo|alias|pera(?:i)?|opa|desculpa|errei|na verdade),? (?=\S)|,? nao,? nao,? (?=\S)|, nao,? (?=\S)/.exec(n); if (!m) return p;
  const antes = n.slice(0, m.index), resto = p.slice(m.index + m[0].length).replace(/^n[aã]o,? /i, ""), r = semAcento(resto);
  const de = Math.max(0, ...[...antes.matchAll(/(?:, (?:e |depois )?| e (?:depois )?| depois )(?=\S)/g)].map((x) => x.index + x[0].length)), ordem = antes.slice(de);
  // "Bota o Chrome na esquerda, não, na direita"; "liga a lanterna, quer dizer, desliga".
  const lado = / (?:n|pr)[oa] (?:esquerda|direita)$/.exec(ordem); if (lado && /^(?:n|pr)[oa] (?:esquerda|direita)[.!]?$/.test(r)) return `${p.slice(0, de + lado.index)} ${resto}`;
  const so = /^((?:des)?(?:lig|ativ)\w*|abr\w*|fech\w*|(?:min|max)imiz\w*)[.!]?$/.exec(r), alvo = /^\w+ (.+)$/.exec(ordem); if (so && alvo && VERBO.test(ordem) && !ESCREVER.test(ordem)) return `${p.slice(0, de)}${so[1]} ${p.slice(de + ordem.indexOf(alvo[1]), m.index)}`;
  // "Abre a calculadora e o bloco de notas, quer dizer, o Paint": numa lista, troca só o último.
  if (!VERBO.test(`${ordem} `) && !antes.split(/, | e | depois /).some((x) => ESCREVER.test(x)) && !VERBO.test(r) && r.split(" ").length <= 12 && ordem.split(" ").length <= 5) {
    const lista = antes.slice(0, de).split(/, (?:e |depois )?| e (?:depois )?| depois /).filter((x) => x.trim()).reverse().find((x) => VERBO.test(x));
    if (lista && /^(?:(?:mano|cara|ei|lume|por favor|pode|agora),? )*(?:abr|fech|minimiz|maximiz)/.test(lista)) return p.slice(0, de) + resto;
  }
  if (ESCREVER.test(ordem.replace(ENCHE, "")) || !VERBO.test(ordem)) return p;
  if (VERBO.test(r)) return p.slice(0, de) + resto;
  const verbo = /^(?:(?:mano|cara|ei|lume|por favor|pode|agora),? )*(?:abr|fech|minimiz|maximiz|entr|acess|toc|pesquis|procur)\S*(?: n[oa](?= ))?/.exec(ordem);
  // Sem outra ordem depois, a correção é só do nome.
  return verbo && r.split(" ").length <= 12 ? `${p.slice(0, de + verbo[0].length)} ${/ n[oa]$/.test(verbo[0]) ? resto.replace(/^(?:n?[oa]) /i, "") : resto}` : p;
}
/** Jeitos de dizer que são outra coisa: "abre duas janelas do Chrome, uma no X e outra no Y", "vê no Google que horas são". Pura. */
function traduzir(p: string): string {
  const uma = /^(abr\S*) (?:duas|dois|2) (?:janelas|abas|guias) (?:d[oa]|n[oa]) [^,:]{3,20}?[,:]? uma (?:n[oa]|com|com [oa]|d[oa]) (.{2,30}?),? e (?:a )?outra (?:n[oa]|com|com [oa]|d[oa]) (.{2,30})$/i.exec(p);
  if (uma) return `${uma[1]} o ${uma[2]}, ${uma[1]} o ${uma[3]}`;
  const ve = /^(?:v[eê]|olha|confere|checa) no google (?:pra mim )?(?:se |sobre )?(.{3,120})$/i.exec(p);
  return ve ? `pesquisa ${ve[1]} no google e me fala` : p;
}

/** Tira o que é só jeito de falar: "quero que você abra", "primeiro", "pra mim?", "abre 3 abas: X, Y e Z". Pura. */
function arrumar(p: string): string {
  const mesma = (t: string) => semAcento(t).length === t.length;
  let t = p.slice(ENCHE.exec(semAcento(p))?.[0].length ?? 0);
  // "Depois que abrir o Discord, abre o Spotify": as duas são com ele.
  const q = /^(?:depois que|assim que|logo que|quando) (?:voce |vc )?(?=(?:abr|fech|minimiz|maximiz|entr)\w*r [^,]+, )/.exec(semAcento(t)); if (q) t = t.slice(q[0].length);
  const n = semAcento(t); if (!mesma(t)) return p;
  if (!/(?:^| )(?:escrev|digit|anot|mand|respond|envi)/.test(n)) { const s = SOBRA.exec(n); if (s) t = t.slice(0, s.index); }
  // "Primeiro abre o Paint, segundo abre a calculadora, terceiro…": a conta é da lista, e não do pedido.
  if (/^primeiro\b/.test(semAcento(p))) t = t.replace(/[,;.] (?:e )?(?:segundo|terceiro|quarto|quinto|sexto|s[eé]timo|oitavo|nono|d[eé]cimo|[uú]ltimo),? (?=(\S+ \S+))/gi, (m, ordem: string) => (VERBO.test(`${semAcento(ordem)} `) ? "; " : m));
  // "Fecha o Discord mas deixa o Spotify aberto": deixar como está não é ordem.
  if (/^(?:fech|minimiz)/.test(n)) t = t.replace(/,?(?: mas| e| s[oó])+ deixa (?:s[oó] )?(?:o|a|os|as) .{2,40} abert[oa]s?[.!]?$/i, "");
  // "Liga o Wi-Fi e me avisa": ele já avisa quando acaba. "Me avisa às 8" é outra coisa.
  if (!/(?:^| )(?:escrev|digit|anot|mand|respond|envi)/.test(n)) t = t.replace(/(\S),?(?: e)?(?: depois)? me avis[ae](?: quando (?:acabar|terminar|ficar pronto|estiver pronto))?$/i, "$1");
  // "Abre os três: Discord, Spotify e Steam"; "abre o Discord, se não tiver aberto" (se estiver, ele só vem para a frente).
  t = t.replace(/^(abr\S*) (?:[oa]s )?(?:dois|duas|tr[eê]s|quatro|cinco|tudo|todos)(?: programas| apps| aplicativos| sites| coisas)?: ?/i, "$1 ").replace(/^(abr[^,]*?),? (?:s[oó] )?se (?:j[aá] )?n[aã]o (?:tiver|estiver) abert[oa]s?$/i, "$1");
  t = t.replace(/^(abr\S*) (?:[oa] )?(?:chrome|navegador|google|edge|brave|opera|firefox) (?:n[oa]|em) (?=site|p[aá]gina)/i, "$1 o ");
  return t.replace(/^(abr\S*) (?:\S+ )?(?:abas?|guias?) (?:no|na) ([^:,]{3,25}?)(?:: ?|, ?| com )(?:uma (?:com|d[oa]) )?(?=\S)/i, "$1 o $2, ");
}

/** "Abre o Paint a Calculadora", falado sem vírgula: dois nomes que ele conhece são dois. */
function colados(parte: string, conhece: (nome: string) => boolean): string[] {
  const m = /^(\S+) ((?:o|a|os|as) .+)$/i.exec(parte); if (!m || !/^(?:abr|fech|minimiz|maximiz)/.test(semAcento(m[1]))) return [parte];
  // "Abre o WhatsApp Instagram e TikTok": sem artigo no meio, só quando cada palavra é um nome e as duas juntas não são.
  const soltos = m[2].split(" ").slice(1);
  if (soltos.length > 1 && soltos.length < 5 && !conhece(semAcento(soltos.join(" "))) && !/^(?:google|microsoft|windows|xbox|amazon|adobe)$/i.test(soltos[0]) && soltos.every((x) => conhece(semAcento(x)))) return soltos.map((x) => `${m[1]} ${x}`);
  const nomes = m[2].split(/ (?=(?:o|a|os|as) )/i);
  return nomes.length > 1 && nomes.every((x) => conhece(semAcento(x).replace(/^\S+ /, ""))) ? nomes.map((x) => `${m[1]} ${x}`) : [parte];
}
/** "Manda oi pra Ana e pro Pedro" são duas mensagens; "manda oi pra Ana e tudo bem pro Pedro", também. */
function paraCadaUm(parte: string): string[] {
  const n = semAcento(parte), P = "(?:pra|pro|para o|para a|para)", G = "([^,\"“:]{2,30}?)";
  const m = new RegExp(`^((?:mand|envi)\\w*) (?!${P} )([^,"“:]{1,40}?) (${P}) ${G} e (?:([^,"“:]{1,40}?) )?(${P}) ${G}( n[oa] (?:whats\\w*|zap|discord|telegram|instagram))?$`).exec(n);
  // "Manda feliz natal pra Ana, Pedro e João no WhatsApp": uma para cada.
  const l = new RegExp(`^((?:mand|envi)\\S* (?!${P} )[^,"“:]{1,40}? )(${P}) ([^"“:]{5,80}?)( n[oa] (?:whats\\w*|zap|discord|telegram|instagram|insta))?$`).exec(n);
  // Nome seguido de "pro" sem "e" nem vírgula, depois de um que não tinha: é outro recado ("pra Ana e tudo bem pro Pedro").
  if (l && n.length === parte.length && !/\bque\b/.test(n) && !/(?:, | e )(?!e |pr[ao] )[^,]+? pr[ao] /.test(l[3])) {
    const de = l[1].length + l[2].length + 1, nomes = parte.slice(de, de + l[3].length).split(/, (?:e )?| e | (?=pr[ao] )/i).map((x) => x.replace(/^pr[ao] /i, "").trim());
    if (nomes.length > 2 && nomes.length < 9 && nomes.every((x) => x && x.split(" ").length < 4 && !VERBO.test(semAcento(x)))) return nomes.map((x) => `${parte.slice(0, l[1].length)}para ${x}${l[4] ? parte.slice(-l[4].length) : ""}`);
  }
  if (!m || n.length !== parte.length || /\bque\b/.test(n)) return [parte];
  const app = parte.slice(parte.length - (m[8]?.length ?? 0)), sem = parte.slice(0, parte.length - app.length), quem2 = sem.slice(-m[7].length), a = m[1].length + 1, i1 = a + m[2].length + 1 + m[3].length + 1;
  const quem1 = sem.slice(i1, i1 + m[4].length), msg1 = sem.slice(a, a + m[2].length), j = i1 + m[4].length + 3, msg2 = m[5] ? sem.slice(j, j + m[5].length) : msg1;
  return [`${m[1]} ${msg1} ${m[3]} ${quem1}${app}`, `${m[1]} ${msg2} ${m[6]} ${quem2}${app}`];
}
const QUANTAS: Record<string, number> = { duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5 };
/** "Rola a tela 3 vezes", "passa 3 vídeos", "liga a lanterna por 10 segundos". Pura. */
function repetir(parte: string): string[] {
  const n = semAcento(parte).replace(/[.!?]+$/, ""), luz = /^(lig|acend)\w* a (lanterna|luz) (?:por|durante) (\d{1,3} (?:segundos?|minutos?))$/.exec(n);
  if (luz) return [`liga a ${luz[2]}`, `espera ${luz[3]}`, `desliga a ${luz[2]}`];
  const m = /^((?:desc|rol|sob|volt)\w*(?: a tela| a pagina| pra cima| pra baixo| para cima| para baixo)*) (\d|duas|tres|quatro|cinco) vezes$/.exec(n), v = /^(?:pass|pul)\w* (?:uns |mais )?(\d|dois|tres|quatro|cinco) (?:videos?|reels?|shorts?|tik ?toks?)$/.exec(n);
  const vezes = m ? QUANTAS[m[2]] ?? Number(m[2]) : v ? QUANTAS[v[1]] ?? Number(v[1]) : 0;
  return vezes ? Array.from({ length: vezes }, () => (m ? parte.slice(0, m[1].length) : "passa o reels")) : [parte];
}
/** "Abre o Discord e o Spotify, espera e minimiza os dois": um gesto para cada um que ele acabou de abrir. */
function osDois(parte: string, i: number, l: string[]): string[] {
  const m = /^((?:fech|minimiz|maximiz)\w*) (?:(?:os|as) (dois|duas|tres|quatro)|eles|elas)(?: de novo)?[.!]?$/.exec(semAcento(parte)); if (!m) return [parte];
  const nomes = l.slice(0, i).filter((x) => ABRIR.test(`${semAcento(x)} `)).map((x) => x.replace(/^.*?\babr\S*\s+(?:a[ií] )?/i, "")), n = m[2] ? { dois: 2, duas: 2, tres: 3, quatro: 4 }[m[2]]! : nomes.length;
  return nomes.length && nomes.length >= n ? nomes.slice(-n).map((x) => `${parte.slice(0, m[1].length)} ${x}`) : [parte];
}
const CHAVE = /^(?:o |a |os )?(?:wi-?fi|bluetooth|gps|localizacao|modo (?:aviao|escuro|noturno|foco)|lanterna|nfc|dados moveis|hotspot|luz noturna)$/;
/** "Liga o Wi-Fi e o Bluetooth", "cria três pastas: A, B e C", "fecha 3 abas": um de cada vez. */
function umPorUm(parte: string): string[] {
  const n = semAcento(parte).replace(/[.!?]+$/, ""), c = /^((?:des)?(?:lig|ativ)\w*) (.+)$/.exec(n), l = c ? c[2].split(/, (?:e )?| e /) : [];
  if (c && l.length > 1 && l.every((x) => CHAVE.test(x))) return l.map((x) => `${c[1]} ${x}`);
  const abas = /^(abr|fech)\w* (\d|duas|tres|quatro|cinco) (?:(?:novas )?(?:abas|guias)(?: novas)?)$/.exec(n);
  if (abas) return Array.from({ length: QUANTAS[abas[2]] ?? Number(abas[2]) }, () => (abas[1] === "abr" ? "abre uma aba nova" : "fecha a aba"));
  const pastas = /^(cri\w*) (?:\d |duas |tr[eê]s |quatro |cinco |as |umas )?pastas(?: novas)?(?::| chamadas| com os nomes)?:? (.+)$/i.exec(parte);
  return pastas ? pastas[2].split(/, (?:e )?| e /).map((x) => `${pastas[1]} uma pasta chamada ${x.trim()}`) : [parte];
}
/** "Bota o Chrome na esquerda e o Word na direita": um de cada vez. */
function cadaLado(parte: string): string[] {
  const m = /^(\S+) (.+? (?:n[oa]|pr[oa]) (?:lado )?(?:esquerd|direit)[oa]) e (.+ (?:n[oa]|pr[oa]) (?:lado )?(?:esquerd|direit)[oa])$/i.exec(parte);
  return m && /^(?:deix|bot|coloc|poe|ponh|jog|mand|abr)/.test(semAcento(m[1])) ? [`${m[1]} ${m[2]}`, VERBO.test(semAcento(m[3])) ? m[3] : `${m[1]} ${m[3]}`] : [parte];
}
/** "Coloca um vídeo de bolo no YouTube": a busca vai direto, e aí é só escolher o vídeo. */
function videoNoYoutube(parte: string, i: number, l: string[]): string[] {
  // "Vai no YouTube e coloca a última do Matuê": é lá, e não no Spotify.
  const la = i && /\b(?:youtube|yt)$/.test(semAcento(l[i - 1])) && !/\bmusic\b/.test(semAcento(l[i - 1])) && /^(?:coloc|bot|poe|toc)\w* (?:pra tocar |um video d[eoa] |o video d[eoa] )?(?!.*\b(?:primeir|segund|terceir|tela|legenda|volume|velocidade|fila|qualidade|pausa))(.+)$/.exec(semAcento(parte));
  // "Pesquisa gol do Flamengo e abre o primeiro".
  if (i && /\b(?:youtube|yt)\b/.test(semAcento(l.slice(0, i).join(" "))) && /^(?:pesquis|procur|busc)/.test(semAcento(l[i - 1])) && /^(?:abr|clic|coloc|bot|toc|assist)\w* (?:n?[oa] )?primeir[oa](?: video| resultado)?[.!]?$/.test(semAcento(parte))) return ["clica no primeiro vídeo dos resultados"];
  if (la) return [`pesquisa ${parte.slice(-la[1].length)} no YouTube`, "clica no primeiro vídeo dos resultados"];
  const m = /^(?:coloc|bot|poe|toc|abr|assist)\w* (?:um |uns |o |algum )?(?:videos?|clipes?|trailers?) (?:de |do |da |dos |das |sobre )?(.+) no (?:youtube|yt)$/.exec(semAcento(parte));
  if (!m) return [parte];
  const onde = semAcento(parte).lastIndexOf(m[1]);
  return [`pesquisa ${parte.slice(onde, onde + m[1].length)} no YouTube`, "clica no primeiro vídeo dos resultados"];
}
/** "Abre o VS Code e o Chrome lado a lado": abre os dois, e depois arruma. */
function ladoALado(l: string[]): string[] {
  const fim = l.at(-1) ?? "", m = /,? lado a lado[.!]?$/i.exec(fim); if (l.length < 2 || !m || !ABRIR.test(semAcento(fim))) return l;
  let k = 0; while (k < l.length && ABRIR.test(`${semAcento(l[l.length - 1 - k])} `)) k++;
  return k < 2 || k > 4 ? l : [...l.slice(0, -1), fim.slice(0, m.index), `deixa ${["os dois", "os três", "os quatro"][k - 2]} lado a lado`];
}
/** "Desliga o wifi e liga de novo", "cria a pasta X e abre ela", "tira um print e abre no Paint": o que ficou subentendido. */
function completar(parte: string, i: number, l: string[], conhece: (nome: string) => boolean): string[] {
  const n = semAcento(parte), antes = l[i - 1]; if (!antes) return [parte];
  // A conta já responde sozinha: "faz 25 vezes 4 e me fala o resultado".
  if (/^(?:me )?(?:fal|diz|cont|mostr)\w*(?: (?:a resposta|o resultado|quanto (?:deu|da)|o que deu))?[.!?]*$/.test(n) && contaDe(antes)) return [];
  // "Pesquisa quanto custa um PS5 e me fala": a resposta sai da página que abriu.
  if (/^(?:me )?(?:fal|diz|cont|mostr)\w*(?: (?:a resposta|o resultado|o que (?:deu|achou|apareceu)))?[.!?]*$/.test(n)) { const q = /^(?:pesquis|procur|busc)\S* (?:por |sobre )?(.+?)(?: n[oa] \S+)?$/i.exec(antes); return [q ? `lê a página e me fala: ${q[1]}` : "me fala o que apareceu na tela"]; }
  if (/^volt\w* pr[oa] anterior$/.test(n) && /\baba\b/.test(semAcento(antes))) return ["vai pra aba anterior"];
  const alvo = /^(?:coloc|bot|poe)\w* n[oa] (.+)$/.exec(n); if (alvo && ABRIR.test(`${semAcento(antes)} `) && siteConhecido(alvo[1])) return [`abre o ${parte.slice(-alvo[1].length)}`];
  if (/^deix\w* (?:el[ea] )?(?:minimizad[oa]|em segundo plano)$/.test(n)) { const abriu = l.slice(0, i).reverse().find((x) => ABRIR.test(`${semAcento(x)} `)); return [abriu ? `minimiza ${abriu.replace(/^.*?\babr\S*\s+(?:a[ií] )?/i, "")}` : "minimiza"]; }
  const denovo = /^(?:re)?(?:lig|deslig|ativ|desativ|abr|fech)\w* (?:de novo|novamente|dnv|outra vez)$/.test(n);
  if (denovo && /^\S+ \S/.test(antes)) return [`${parte.split(" ")[0]} ${antes.replace(/^\S+ /, "")}`];
  // "Liga a lanterna e desliga depois de 5 segundos".
  if (/^deix\w* (?:el[ea] )?tocando$/.test(n) && /\b(?:youtube|yt)\b/.test(semAcento(l.slice(0, i).join(" ")))) return ["clica no primeiro vídeo dos resultados"];
  const logo = /^(\w+) (?:depois de|daqui a|apos|em) (\d{1,3} (?:segundos?|minutos?))$/.exec(n);
  if (logo && /^(?:lig|deslig|ativ|desativ|fech|paus|volt|minimiz)/.test(logo[1])) return [`espera ${logo[2]}`, /^volt/.test(logo[1]) ? "volta" : `${logo[1]} ${antes.replace(/^\S+ /, "")}`];
  const pasta = /^abr\w* (?:ela|essa pasta|a pasta)$/.test(n) && /\bpasta (?:nova )?(?:chamada |com o nome (?:de )?)?(.+?)(?= n[ao]s? |$)/i.exec(antes) || /^abr\w* (?:ela|essa pasta|a pasta)$/.test(n) && /\b(?:pra|para) (?:a )?pasta (?:d[aoe] )?(.+)$/i.exec(antes);
  if (pasta) return [`abre a pasta ${pasta[1]}`];
  if (/^copi\w* e col[ae] n[oa] /.test(n)) return ["copia", ...completar(parte.replace(/^\S+ e /, ""), i, l, conhece)];
  const cola = /^col[ae]r? (?:el[ea] |iss[oa] )?n[oa] (.+)$/.exec(n);
  if (cola && conhece(cola[1])) return [`abre o ${parte.slice(-cola[1].length)}`, "cola"];
  // "Copia o parágrafo e cola no Word", mesmo com uma ordem no meio.
  const em = /^(?:abr|col)\w* (?:el[ea] |iss[oa] )?n[oa] (.+)$/.exec(n);
  return em && /\bprint\b/.test(semAcento(antes)) ? [`abre o ${parte.slice(-em[1].length)}`, "cola"] : [parte];
}

/** Parece o nome de um programa, site ou pasta, para "abre X, Y e Z"? */
const nomeCurto = (t: string): boolean => !!t.trim() && t.trim().split(/\s+/).length <= 4 && !/\b(que|para|pra|com|onde|quando|se|nao)\b/.test(t);

/** "Pesquisa tênis no Mercado Livre e na Amazon": a mesma busca em cada lugar. */
function emCadaLugar(parte: string): string[] {
  const n = semAcento(parte), m = /^((?:pesquis|procur|busc)\w* .+?) (?:no|na) ([^,]{2,30}?)(?:, (?:no |na )?([^,]{2,30}?))? e (?:no |na )([^,]{2,30})$/.exec(n);
  const lugares = m ? [m[2], m[3], m[4]].filter(Boolean) : [];
  return m && n.length === parte.length && lugares.every((l) => siteConhecido(l) || pesquisaDireta(`pesquisa x no ${l}`)?.disse) ? lugares.map((l) => `${parte.slice(0, m[1].length)} no ${l}`) : [parte];
}
/** "Abre o Paint, espera 5 segundos e fecha": fecha o Paint, e não o que estiver na frente. */
function fecharOQue(parte: string, i: number, l: string[]): string {
  if (!/^fech\w*(?: el[ae])?[.!]?$/.test(semAcento(parte))) return parte;
  const abriu = l.slice(0, i).reverse().find((x) => ABRIR.test(`${semAcento(x)} `));
  return abriu ? `fecha ${abriu.replace(/^.*?\babr\S*\s+(?:a[ií] )?/i, "")}` : parte;
}

/** É o nome de um programa ou site que ele conhece. `nome` sem acento. Pura. */
export const nomeConhecido = (nome: string, programas: readonly string[] = []): boolean => COMUM.test(nome) || /^pasta \S/.test(nome) || !!siteConhecido(nome) || !!acharNome(nome, programas);

const NA_CALC = "(?:abr|us|peg|entr)\\S* (?:n?a|com a) calc\\w*";
/** "Usa a calculadora pra descobrir a raiz de 259", "raiz de 259, abre a calculadora": abrir, e a conta. Pura. */
export function contaNaCalc(pedido: string): string[] | null {
  const p = pedido.trim().replace(/[.!?]+$/, ""), n = semAcento(p).slice(0, 200); if (n.length !== p.length) return null;
  const ini = ENCHE.exec(n)?.[0].length ?? /^(?:(?:mano|cara|ei|lume|por favor),? )*/.exec(n)![0].length, m = new RegExp(`^${NA_CALC}(?: ai)?(?:,? (?:e|ai|pra|para|depois)(?= )|,)* `).exec(n.slice(ini));
  const conta = m ? p.slice(ini + m[0].length) : p.slice(0, new RegExp(`(?:,| e| ai)* ${NA_CALC}$`).exec(n)?.index ?? 0);
  return conta && contaDe(conta) ? ["abre a calculadora", conta] : null;
}

/** As partes do pedido, na ordem. Uma parte só: ele inteiro. `programas`: para reconhecer "Bloco de notas e Paint". Pura. */
/** "Meu PC demora pra ligar, tira o que abre junto": a primeira metade é o motivo. Como passo, ele fazia tudo, e o passo seguinte desfazia (02/01). */
const RECLAMOU = /^(?:(?:mano|cara|po|olha|ei|lume|ely),? )*(?:(?:(?:o|a|os|as|meus?|minhas?|ess[ea]|aquel[ea]) [^,.;]{2,50}? (?:ta|tao|esta|estao|fica|ficam|ficou|demora|nao|vive|cai|sumiu|travou|parou)|(?:nao )?(?:ta|tao|esta|estao)|nao (?:sai|funciona|conecta|consigo|carrega|liga))\b[^,.;]{0,80})(?:[,;] |\. )(?:(?:entao|ai|por favor|faz favor),? )*/;
export function dividir(pedido: string, programas: readonly string[] = []): Divisao {
  const calc = contaNaCalc(pedido.normalize("NFC")); if (calc) return { partes: calc, restricao: "" };
  if (loginDe(pedido)) return { partes: [pedido.normalize("NFC").trim()], restricao: "" };
  const dito = pedido.normalize("NFC").trim(), motivo = semAcento(dito).length === dito.length ? RECLAMOU.exec(semAcento(dito))?.[0] : "";
  if (motivo && VERBO.test(semAcento(dito.slice(motivo.length)))) return { ...dividir(dito.slice(motivo.length), programas), contou: dito.slice(0, motivo.length).replace(/[,;. ]+$/, "") };
  const conhece = (nome: string) => nomeConhecido(nome, programas);
  // "No YouTube pesquisa lofi", "no Paint, desenha uma casa": primeiro abre o lugar.
  const la = traduzir(corrigirFala(arrumar(pedido.normalize("NFC").trim()))), k = [1, 2, 3].map((q) => new RegExp(`^n([oa]) ((?:[^\\s,]+ ){${q - 1}}[^\\s,]+)(?:, ?| )(?=\\S)`, "i").exec(la)).find((m) => m && conhece(semAcento(m[2])) && VERBO.test(semAcento(la.slice(m[0].length))));
  const p = pontuar(k ? `abre ${k[1]} ${k[2]}, ${la.slice(k[0].length)}` : la, conhece), n = semAcento(p), so: Divisao = { partes: [p], restricao: "" };
  if (n.length !== p.length || p.length > 1500) return so;
  // Texto entre aspas é ditado: não se divide.
  const aspas = [...n.matchAll(/["“][^"”]*["”]/g)].map((m) => [m.index, m.index + m[0].length]);
  const cortes = [...n.matchAll(SEPARA)].filter((m) => !aspas.some(([a, b]) => m.index > a && m.index < b));
  const partes: string[] = [], restricoes: string[] = [];
  let inicio = 0, nega = false;
  const guardar = (fim: number) => { const t = p.slice(inicio, fim).trim().replace(/[.,;]+$/, ""); if (t) (nega ? restricoes : partes).push(nega ? t.replace(/^(?:mas )?s[oó] (?=n[aã]o|sem)/i, "") : listando ? `${listando} ${t}` : t); };
  let listando = "";
  for (let i = 0; i < cortes.length; i++) {
    const m = cortes[i], a = n.slice(inicio, m.index).trim(), depois = m.index + m[0].length, resto = n.slice(depois), forte = FORTE.test(m[0]);
    if (!a || /^\S+$/.test(a) && !listando && !(SOZINHO.test(a) && m[0].includes(","))) continue; // "abre aí o YouTube"
    if (!partes.length && !/[,.;]/.test(a) && CONTOU.test(a)) continue; // o caso que ele contou vai junto com o pedido
    const atual = listando ? `${listando} ${a}` : a, verbo = ABRIR.test(`${atual} `) ? "abre" : EM_LISTA.exec(`${atual} `)?.[1] ?? "";
    let corta = false, lista = "", negaAgora = false;
    // Num texto ditado, "quero ir mas não posso" é o texto; "mas não envia" é ordem.
    // "Abre o Paint, depois quanto é 12 vezes 8": sem verbo, mas é outra coisa.
    if (forte && contaDe(/^quanto (?:e|eh|da|fica) [^,;]+?(?= depois | ai |[,;]|$)/.exec(resto)?.[0] ?? "")) corta = true;
    else if (NEGA.test(resto) && (!ESCREVER.test(atual) || /^(?:mas )?(?:so )?(?:nao|sem) (?:(?:me|precisa) )?(?:envi|mand|salv|public|post|fech|apert|clic|confirm|apag)/.test(resto))) corta = negaAgora = true;
    else if (VERBO.test(resto) || /^(?:maximiz|minimiz|fech|instal|baix|volt|resum|salv|imprim|esvazi|copi|col[ae]|paus|traduz|desc|sob)\w*(?=[.!]?$|,| e | depois | ai )|^deix\w* [^,;.]*\b(?:lado a lado|esquerda|direita|minimizad[oa]|maximizad[oa]|tocando|segundo plano)\b|^(?:me )?(?:fal|diz|cont|mostr)\w*(?: (?:a resposta|o resultado|o que (?:deu|achou|apareceu)))?[.!?]*$/.test(resto)) {
      const ditado = ESCREVER.test(atual);
      // "Pega o código da aba Pedido e coloca na aba Rastreio": a segunda metade, sozinha, não diz o que colocar (02/01).
      if (/^(?:(?:agora|ai) )?(?:peg|copi)\w* \S/.test(atual) && /^(?:coloc|bot|col|poe|ponh|jog|pass|escrev|digit)\w* (?:(?:ele|ela|isso|tudo) )?(?:n[oa]s?|em|pr[oa]|para [oa]) (?:\S+ )?(?:abas?|campo|coluna|celula|caixa|linha|outr[oa])\b/.test(resto)) continue;
      // "Clica em salvar e fechar", "anota que preciso abrir a conta e fechar o contrato": só é outra ordem se a primeira também veio assim ("quero fechar X e abrir Y").
      const solto = !forte && /^[a-z]+[aei]r\b/.test(resto) && !/^[a-z]+[aei]r\b/.test(atual);
      corta = solto ? false : !ditado || (/:/.test(atual) ? /[a-z]/.test(m[0].replace(/\be\b/g, "")) && forte : forte || !FIM_DO_TEXTO.test(resto));
    } else if (verbo && !nega && !/ (?:menos|exceto|tirando) /.test(atual)) {
      // "abre X, Y e Z": o próximo pedaço é outro nome.
      const prox = resto.slice(0, (cortes[i + 1]?.index ?? n.length) - depois).trim(), nome = prox.replace(/^(?:o|a|os|as|meu|minha) /, "").replace(/ (?:na|no lado|pra|a) (?:esquerd[ao]|direit[ao])$/, "");
      corta = nomeCurto(nome) && (verbo !== "abre" ? conhece(nome) : /^(?:o|a|os|as|meu|minha) /.test(prox) || conhece(nome) || (cortes.length > 1 && m[0].includes(",")));
      if (corta) lista = verbo;
    }
    if (!corta) continue;
    guardar(m.index); inicio = depois; listando = lista; nega = negaAgora;
  }
  guardar(p.length);
  // "Preenche a ficha e salva o rascunho": a primeira parte, sozinha, não saberia que não é para enviar.
  const restricao = restricoes.join("; ") || (partes.length > 1 && partes.some((x) => /\brascunho\b/i.test(x)) && !partes.some((x) => /^(?:envi|mand|public|post)/i.test(x)) ? "não envia" : "");
  const abrirProgramas = partes.map((x) => enxugar(x, programas)).map((x) => (ABRIR.test(`${semAcento(x)} `) ? x.replace(/ em (?:uma|outra|nova)(?: nova)?(?: aba| guia)?$/i, "") : x)).flatMap((x) => { const m = /^(abr\S* .+?) (?:em |n)uma (?:nova )?(aba|janela|guia) (an[oô]nima|privada)$/i.exec(x); return m ? [m[1], `abre uma ${m[2]} ${m[3]}`] : [x]; }).flatMap(umPorUm).flatMap(repetir).flatMap(osDois).reduce<string[]>((l, x) => { if (l.length && continuaConta(x) && contaDe(l[l.length - 1])) l[l.length - 1] += `, ${x}`; else l.push(x); return l; }, []).flatMap(emCadaLugar).flatMap(cadaLado).flatMap((x) => colados(x, conhece)).map((x) => { const m = /^(?:inici|rod|execut)\S* (?:o |a )?(.+)$/i.exec(x); return m && acharNome(m[1], programas) ? `abre ${m[1]}` : x; });
  const todas = ladoALado(abrirProgramas).flatMap(paraCadaUm).flatMap((x) => { const m = /^(abr\S* .+?) n?a (outra tela|segunda tela|outro monitor)[.!]?$/i.exec(x); return m ? [m[1], `passa a janela pra ${m[2]}`] : [x]; }).flatMap((x, i, l) => completar(x, i, l, conhece)).flatMap(videoNoYoutube).map(fecharOQue)
    // A busca e o site já abrem em aba própria: a aba nova ficaria vazia.
    .filter((x, i, l) => !(i + 1 < l.length && /^(?:abr|cri)\w* (?:uma |outra )?(?:nova aba|aba(?: nova)?)$/.test(semAcento(x)) && x !== l[i + 1] && /^(?:pesquis|abr|entr|acess|vai )/.test(semAcento(l[i + 1]))))
    // "Abre o chess.com e faz login" é uma coisa só: a página de entrar.
    .reduce<string[]>((l, x) => { const junto = l.length ? `${l.at(-1)} e ${x}` : ""; if (junto && !loginDe(l.at(-1)!) && loginDe(junto)) l[l.length - 1] = junto; else l.push(x); return l; }, []);
  // "Abre o Discord mas não entra em call": só abrir já respeita.
  if (todas.length < 2) return partes.length > 1 ? { partes: todas, restricao } : restricao && (pesquisaDireta(todas[0] ?? "") || ABRIR.test(semAcento(todas[0] ?? "")) && conhece(semAcento(todas[0]).replace(/^\S+ (?:o |a )?/, ""))) ? { partes: todas, restricao } : so;
  return { partes: juntarJogo(todas), restricao };
}

/** "Abre o GeoGuessr e joga uma partida" é uma coisa só: quem cuida é o jogo. */
function juntarJogo(partes: string[]): string[] {
  const ehJogo = partes.map((t) => !/^(?:pesquis|procur|busc|le a pagina|escrev|digit|mand|envi|respond|anot)/.test(semAcento(t)) && (!!jogoDoPedido(t) || falaDeJogo(t))); let i = ehJogo.indexOf(true); if (i < 0) return partes;
  let f = i; while (ehJogo[f + 1]) f++;
  if (i > 0 && jogoDoPedido(`joga ${partes[i - 1]}`)) i--;
  return [...partes.slice(0, i), partes.slice(i, f + 1).join(" e "), ...partes.slice(f + 1)];
}

/** "E depois abre o YouTube", com uma tarefa andando: é mais uma, e não uma correção. Devolve as partes, ou null. Pura. */
export function acrescimo(texto: string, programas: readonly string[] = [], ultima = ""): string[] | null {
  const t = texto.normalize("NFC").trim(), n = semAcento(t), m = RECADO.exec(n);
  // "E o Discord também": o mesmo que ele acabou de pedir, com outro nome.
  const outro = /^(?:ah?,? )?(?:e )?((?:o|a) (.+?)),? tambem[.!]?$/.exec(n), igual = /^(abr|fech|minimiz|maximiz)\S* /.exec(semAcento(ultima));
  if (outro && igual && n.length === t.length && (siteConhecido(outro[2]) || acharNome(outro[2], programas))) return [`${ultima.split(" ")[0]} ${t.slice(n.indexOf(outro[1]), n.indexOf(outro[1]) + outro[1].length)}`];
  if (!m || n.length !== t.length || !(VERBO.test(n.slice(m[0].length)) || /^(?:salv|minimiz|maximiz|fech|envi|copi|imprim)\w*[.!]?$/.test(n.slice(m[0].length)))) return null;
  return dividir(t.slice(m[0].length), programas).partes;
}

export interface Feita { parte: string; r: Fim }
const DEU_ERRADO = /^(?:infelizmente )?(?:eu )?nao\b|\bainda nao apareceu\b|\bnao (?:achei|encontrei|consegui|esta instalad|existe|foi possivel|deu)\b/;
const falhou = (f: Feita): boolean => f.r.fim !== "feito" || DEU_ERRADO.test(semAcento(f.r.texto));
const PERGUNTA = /\?|^(?:o que|qual|quais|quant|quem|onde|quando|me (?:fala|diz|conta)|ve |veja|olha|le |leia|calcula|faz .*\d)/;
/** "a", "a e b", "a, b e c". */
const lista = (l: string[]): string => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
const semPonto = (t: string) => t.trim().replace(/[.\s]+$/, "");

const NO_PASSADO: Record<string, string> = { fazendo: "fiz", vendo: "vi", lendo: "li", dizendo: "disse", trazendo: "trouxe", pondo: "pus", indo: "fui", tendo: "tive", podendo: "pude", dando: "dei" };
/** "Minimizando a pasta X." conta o que já acabou: "Minimizei a pasta X." Pura. */
export const noPassado = (t: string): string => t.replace(/(^|[.!] )(?:(?:estou|to|tô) )?([A-Za-zÀ-ÿ]+?)([aei])ndo(?= )/gi, (tudo, antes: string, raiz: string, v: string) => {
  const certo = NO_PASSADO[semAcento(`${raiz}${v}ndo`)] ?? (v !== "a" ? `${raiz}i` : `${/c$/i.test(raiz) ? `${raiz.slice(0, -1)}qu` : /g$/i.test(raiz) ? `${raiz}u` : raiz.replace(/ç$/, "c")}ei`);
  return /^(?:qu|segu|toc|rod|continu|esper|aguard|us)$/i.test(raiz) ? tudo : `${antes}${certo[0].toUpperCase()}${certo.slice(1)}`;
});
/** "Minimizei A. Minimizei B." vira uma frase só. */
function juntarIguais(l: string[]): string[] {
  const sai: { verbo: string; nomes: string[] }[] = [];
  for (const x of l) { const m = /^(Fechei|Minimizei|Maximizei|Restaurei|Abri) ([^.]+)\.$/.exec(x), fim = sai.at(-1); if (m && fim?.verbo === m[1]) fim.nomes.push(m[2]); else sai.push(m ? { verbo: m[1], nomes: [m[2]] } : { verbo: "", nomes: [x] }); }
  return sai.map((s) => (!s.verbo ? s.nomes[0] : `${s.verbo} ${s.nomes.length > 1 && s.nomes.every((n) => n.startsWith("a pasta ")) ? `as pastas ${lista(s.nomes.map((n) => n.slice(8)))}` : lista(s.nomes)}.`));
}

/** O que aconteceu, sem repetir tudo: o que deu, as respostas e o que ficou faltando. Pura. */
export function resumir(feitas: Feita[], faltam: string[] = []): string {
  const boas = feitas.filter((f) => !falhou(f)), ruins = feitas.filter(falhou), sai: string[] = [];
  const abertos = boas.map((f) => ABRIR.exec(`${semAcento(f.parte)} `) && f.parte.replace(/^.*?\babr\S*\s+(?:a[ií] )?/i, ""));
  if (boas.length && abertos.every(Boolean)) sai.push(`Abri ${lista(abertos as string[])}.`);
  else if (juntarIguais(boas.map((f) => f.r.texto)).length === 1) sai.push(...juntarIguais(boas.map((f) => f.r.texto)));
  else if (boas.length > 3) { sai.push(`Pronto, fiz ${ruins.length || faltam.length ? `${boas.length} de ${feitas.length + faltam.length}` : `as ${boas.length} coisas`}.`); for (const f of boas) if (PERGUNTA.test(semAcento(f.parte))) sai.push(`${semPonto(f.r.texto)}.`); }
  else sai.push(...juntarIguais(boas.map((f) => `${semPonto(f.r.texto)}.`)));
  for (const f of ruins) sai.push(`Não deu: ${semPonto(f.parte)} (${semPonto(f.r.texto)}).`);
  if (faltam.length) sai.push(`Faltou: ${lista(faltam)}.`);
  return [...new Set(sai)].join(" ").slice(0, 700);
}

/** Precisa do resultado da parte anterior ("pesquisa ele", "escreve o resultado")? */
const DEPENDE = /\b(ele|ela|isso|isto|esse|essa|nele|nela|la|o resultado|a resposta|o valor)\b/;

/** "Mas não envia" vai colado em quem escreve ou manda, onde as travas leem; num "abre X" só atrapalha. Pura. */
export const comRestricao = (parte: string, restricao: string): string => (restricao && !ABRIR.test(`${semAcento(parte)} `) ? `${parte}, mas ${restricao}` : parte);

/** A reclamação, para o cérebro entender o pedido que veio depois dela. */
export const oMotivo = (contou: string | undefined): string => (contou ? `O motivo do pedido, nas palavras dele: "${contou}".` : "");
/** O que o cérebro precisa saber fora da parte que está fazendo. */
export const contexto = (feitas: Feita[], i: number, total: number, restricao: string): string => [
  feitas.length ? `Este pedido veio logo depois destes, que já ficaram prontos (não repita): ${feitas.map((f, k) => `${k + 1}. ${f.parte} → ${f.r.texto}`).join(" | ").slice(0, 1200)}` : "",
  restricao ? `Ele avisou: ${restricao}.` : "",
  `Faça só o que está em PEDIDO e conclua assim que estiver feito${i + 1 < total ? ": depois disso ele ainda vai pedir outra coisa, em separado" : ""}. Se precisa de outro programa, use abrir. Ao concluir, diga em "fala" o que ficou pronto e, se ele pede para ver, ler ou calcular, o valor exato.`,
].filter(Boolean).join("\n");

const NO_LUGAR = /^((?:me )?(?:pesquis|procur|busc|escrev|digit|anot)\S* (?:por |sobre )?)(ele|ela|isso|isto|esse|essa|(?:o|a|esse|essa) (?:resultado|resposta|valor|endereco|nome|numero|total|preco))(?= |$)/;
/**
 * "Pesquisa ele no navegador" vira "pesquisa Rua das Flores, 120 no navegador" antes de começar. O valor
 * tem que estar escrito no que já ficou pronto: nada inventado. Sem certeza, a parte segue como veio.
 */
async function trocarPronome(parte: string, feitas: Feita[], achar?: (palavra: string, parte: string, texto: string) => Promise<string>, antes: string[] = []): Promise<string> {
  // Sem nada feito neste pedido, "ele" é do anterior. "Isso" e "esse" aí costumam ser o que está na tela.
  const limpa = semAcento(parte), m = NO_LUGAR.exec(limpa), fonte = feitas.length || /^(?:iss|ist|ess)/.test(m?.[2] ?? "") ? feitas.filter((f) => !falhou(f)).map((f) => f.r.texto) : antes;
  if (!m || !fonte.length || limpa.length !== parte.length) return parte;
  const conta = /resultado|valor|total|isso/.test(m[2]) ? / = (-?[\d.,]*\d)\.?$/.exec((feitas.length ? feitas.filter((f) => !falhou(f) && !ABRIR.test(`${semAcento(f.parte)} `)).at(-1)?.r.texto : antes.at(-1)) ?? "")?.[1] : "";
  const v = (conta || await achar?.(m[2], parte, (feitas.length ? feitas.filter((f) => !falhou(f)).map((f) => `${f.parte} → ${f.r.texto}`) : antes.map((t) => `→ ${t}`)).slice(-3).join("\n")).catch(() => "") || "").trim().replace(/^["“']+|["”'.]+$/g, "");
  if (!v || v.length > 120 || !semAcento(fonte.join("\n")).includes(semAcento(v))) return parte;
  return `${parte.slice(0, m[1].length)}${v}${parte.slice(m[0].length)}`;
}

/** "Diga o nome", "me peça de novo": o texto já traz o que fazer. */
const TEM_SAIDA = /\bdiga\b|\bme (?:peca|chame|diga)\b|\bpeca de novo\b|\btermine\b|\bcomece\b/;
/**
 * Nenhuma parada fica muda ou vaga: conta até onde chegou, o que faltou e o que falar para seguir. `passos`:
 * o que ele mostrou enquanto fazia. Pura.
 */
export function contarParada(r: Fim, pedido: string, passos: readonly string[]): Fim {
  const falta = / (?:Não deu|Faltou): |^Não deu: /.test(r.texto);
  if (r.fim === "feito") return falta ? { ...r, texto: `${r.texto} Diga "continua" que eu tento de novo o que faltou.` } : r;
  const ate = [...new Set(passos.map((p) => (/^Escrev/.test(p) ? "escrevi o texto" : semPonto(noPassado(`${p} `)))))].slice(-2).map((p) => `${p[0].toLowerCase()}${p.slice(1)}`);
  if (!/^Parei\.(?= |$)/.test(r.texto)) {
    const t = r.texto.replace(/ Diga "continua" que eu sigo de onde parei\.$/, ""), volta = ate.length || falta ? "continua" : "tenta de novo";
    if (TEM_SAIDA.test(semAcento(t))) return r;
    return { ...r, texto: `${/[?!]$/.test(t) ? t : `${semPonto(t)}.`} ${falta ? "" : `${ate.length ? `Cheguei até aqui: ${lista(ate)}. ` : ""}Faltou: ${semPonto(pedido).slice(0, 160)}. `}${/^Certo, /.test(t) ? `Se mudar de ideia, diga "${volta}".` : `Diga "${volta}" que eu ${volta === "continua" ? "sigo daí" : "recomeço"}.`}` };
  }
  const resto = r.texto.slice(6).trim() || `Faltou: ${semPonto(pedido).slice(0, 160)}.`;
  return { ...r, texto: ate.length || r.texto.length > 6 ? `Parei. ${ate.length && r.texto.length <= 6 ? `Cheguei até aqui: ${lista(ate)}. ` : ""}${resto} Diga "continua" que eu sigo daí.` : `Parei antes de começar. ${resto} Diga "tenta de novo" que eu recomeço.` };
}

/** Para "continua": o que deu certo fica pronto; o que falhou volta para a fila, antes do que nem começou. Pura. */
export function paraContinuar(fila: string[], feitas: Feita[]): { fila: string[]; feitas: Feita[] } {
  const boas = feitas.filter((f) => !falhou(f));
  return { fila: [...boas, ...feitas.filter(falhou)].map((f) => f.parte).concat(fila.slice(feitas.length)), feitas: boas };
}

/** As respostas que cabem na pergunta, para virar botão: as que ela mesma oferece, ou Sim e Não. Pura. */
export function opcoesDaPergunta(texto: string): string[] | undefined {
  // "Qual delas?" e a lista embaixo: a pergunta vai para o fim, onde a leitura espera por ela.
  const linhas = texto.split(/\n+/).map((l) => l.trim()).filter(Boolean), item = (l: string) => /^(?:\d+[.)]|[-•*])\s+/.test(l), resto = linhas.filter((l) => !item(l));
  const r = opcoesDaResposta([...resto.slice(0, -1), ...linhas.filter(item), ...resto.slice(-1)].join("\n"));
  // "Achei duas contas: Ana Silva e Ana Souza. Qual delas?"
  const ditas = r.opcoes.length || !/\bqua(?:l|is)\b/i.test(texto) ? [] : (/:\s+([^:?.\n]+)\./.exec(texto)?.[1] ?? "").split(/, (?:e |ou )?| e | ou /).map((x) => x.trim());
  if (ditas.length > 1 && ditas.length < 5 && ditas.every((x) => x && x.length <= 40)) return ditas;
  return r.opcoes.length ? r.opcoes : r.sim ? ["Sim", "Não"] : undefined;
}

export interface ParteDaLista { texto: string; foi: "feito" | "erro" | "agora" | "falta" }
/** O pedido em lista, para mostrar o que já foi. Pura. */
export const listaDasPartes = (fila: string[], feitas: Feita[]): ParteDaLista[] => fila.map((parte, i) => ({ texto: (feitas[i]?.parte ?? parte).slice(0, 120), foi: feitas[i] ? (falhou(feitas[i]) ? "erro" : "feito") : i === feitas.length ? "agora" : "falta" }));

/** Uma parte por vez. `fila` pode crescer no meio. `desde`: o que já estava pronto antes de uma interrupção. */
export async function emPartes(o: {
  fila: string[]; restricao: string; feitas?: Feita[]; sinal: AbortSignal;
  fazer(parte: string, contexto: string, i: number): Promise<Fim>;
  andou?(i: number, total: number, parte: string): void;
  /** O que "ele" quer dizer, lido do que já ficou pronto. */
  achar?(palavra: string, parte: string, texto: string): Promise<string>;
  /** O que o Lume respondeu nos últimos pedidos: "pesquisa ele", sozinho, é sobre isso. */
  antes?: string[];
}): Promise<{ fim: Fim; feitas: Feita[] }> {
  const feitas = o.feitas ?? [];
  for (let i = feitas.length; i < o.fila.length; i++) {
    let parte = o.fila[i]; const total = o.fila.length;
    if (o.sinal.aborted) return { feitas, fim: { fim: "parado", texto: `Parei. ${resumir(feitas, o.fila.slice(i))}` } };
    const antes = feitas[i - 1];
    if (antes && falhou(antes) && DEPENDE.test(semAcento(parte))) { feitas.push({ parte, r: { fim: "erro", texto: "dependia da anterior" } }); continue; }
    parte = await trocarPronome(parte, feitas, o.achar, o.antes);
    o.andou?.(i, total, parte);
    let r = await o.fazer(parte, total > 1 ? contexto(feitas, i, total, o.restricao) : "", i);
    if (r.fim === "feito") r = { ...r, texto: noPassado(r.texto) };
    if (r.fim === "parado") return { feitas, fim: total > 1 ? { fim: "parado", texto: `${semPonto(r.texto)}. ${resumir(feitas, o.fila.slice(i))}` } : r };
    feitas.push({ parte, r });
  }
  if (feitas.length === 1) return { feitas, fim: feitas[0].r };
  return { feitas, fim: { fim: feitas.every(falhou) ? "erro" : "feito", texto: resumir(feitas) } };
}
