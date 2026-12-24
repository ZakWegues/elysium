import { siteConhecido } from "../../actions/sites";
import { acharNome } from "../acharApp";
import { semAcento } from "../texto";
import { falaDeJogo, jogoDoPedido } from "./jogos/pedido";
import type { Fim } from "./tipos";

/**
 * Pedido com várias coisas (24/12): "abre a calculadora, as notas e o navegador" esquecia uma no meio e
 * dizia que terminou. Aqui o pedido vira uma lista, cada parte é feita e conferida sozinha, e o fim conta
 * o que deu e o que não deu.
 */
export interface Divisao { partes: string[]; /** "mas não envia": vale para todas. */ restricao: string }

const VERBO = /^(?:(?:me|voce|pode|vai|ja|la|tambem|agora) )*(abr[aei]r?|entr[ae]r?|acess[ae]r?|volt[ae]r?|v[ae]i? (?:em|na|no|nas|nos|ate|pra|pras|pro|pros|para)|cri[ae]r?|mov[ea]|arrast[ae]|renomei[ae]|organiz[ae]|preench[ea]|clic[ae]|clique|apert[ae]|selecion[ae]|escolh[ea]|marc[ae]|desmarc[ae]|rol[ae]|desc[ea] (?:a|ate)|fech[ae]|maximiz[ae]|minimiz[ae]|escrev[ea]|digit[ae]|anot[ae]|copi[ae]|col[ae]|apag[ae]|exclu[ia]|baix[ae]|envi[ae]|mand[ae]|respond[ea]|lig[ae]|deslig[ae]|ativ[ae]|desativ[ae]|export[ae]|salv[ae]|troc[ae]|mud[ae]|jog[ae]|procur[ae]|pesquis[ae]|busc[ae]|coloc[ae]|bot[ae]|poe|toc[ae]|aument[ae]|abaix[ae]|diminu[ia]|paus[ae]|faz|faca|v[ae]?e|vej[ao]|olh[ae]|le|leia|diz|diga|fal[ae]|cont[ae]|mostr[ae]|calcul[ae]|filtr[ae]|adicion[ae]|inclu[ia]|tir[ae]|lembr[ae]|cancel[ae]|confirm[ae]|instal[ae]|comec[ae]|inici[ae]|compartilh[ae]|traduz|esper[ae]|aguard[ae]) \S/;
const ABRIR = /^(?:(?:mano|cara|ei|o|lume|por favor|pode|agora|tambem|voce),? )*(?:abr[aei]r?|abre ai|acess[ae]r?) /;
/** "Fecha o Discord e o Paint": a lista vale para estes também. */
const EM_LISTA = /^(?:(?:lume|agora|pode|por favor),? )*(fech\w*|minimiz\w*|maximiz\w*) /;
const ESCREVER = /^(?:me )?(?:escrev|digit|anot|mand|respond|envi)/;
const FIM_DO_TEXTO = /^(?:mand|envi|salv|confirm|public|post)/;
const NEGA = /^(?:mas )?(?:nao|sem) /;
const LIGA = "e|ai|dai|entao|depois|dps|em seguida|por fim|por ultimo|no final|tambem";
/** O que separa duas ordens. O grupo diz a força: pontuação e "depois" separam sempre; vírgula e "e", só antes de outra ordem. */
const SEPARA = new RegExp(`(?:\\s*[.;,]|\\s(?:${LIGA})(?=[\\s,]))(?:\\s*,)?(?:\\s+(?:${LIGA}|disso|agora|ja|mas)(?=[\\s,]),?)*\\s+`, "g");
const FORTE = /[.;]|\b(ai|dai|entao|depois|dps|em seguida|por fim|por ultimo|no final)\b/;
const RECADO = new RegExp(`^(?:e|ai|dai|depois|tambem|quando (?:acabar|terminar)|assim que (?:acabar|terminar)|por ultimo|no final)(?: (?:${LIGA}|disso))*,? `);

/** Parece o nome de um programa, site ou pasta, para "abre X, Y e Z"? */
const nomeCurto = (t: string): boolean => !!t.trim() && t.trim().split(/\s+/).length <= 4 && !/\b(que|para|pra|com|onde|quando|se)\b/.test(t);

/** "Pesquisa tênis no Mercado Livre e na Amazon": a mesma busca em cada lugar. */
function emCadaLugar(parte: string): string[] {
  const n = semAcento(parte), m = /^((?:pesquis|procur|busc)\w* .+?) (?:no|na) ([^,]{2,30}?)(?:, (?:no |na )?([^,]{2,30}?))? e (?:no |na )([^,]{2,30})$/.exec(n);
  const lugares = m ? [m[2], m[3], m[4]].filter(Boolean) : [];
  return m && n.length === parte.length && lugares.every((l) => siteConhecido(l)) ? lugares.map((l) => `${parte.slice(0, m[1].length)} no ${l}`) : [parte];
}
/** "Abre o Paint, espera 5 segundos e fecha": fecha o Paint, e não o que estiver na frente. */
function fecharOQue(parte: string, i: number, l: string[]): string {
  if (!/^fech\w*(?: el[ae])?[.!]?$/.test(semAcento(parte))) return parte;
  const abriu = l.slice(0, i).reverse().find((x) => ABRIR.test(`${semAcento(x)} `));
  return abriu ? `fecha ${abriu.replace(/^.*?\babr\S*\s+(?:a[ií] )?/i, "")}` : parte;
}

/** As partes do pedido, na ordem. Uma parte só: ele inteiro. `programas`: para reconhecer "Bloco de notas e Paint". Pura. */
export function dividir(pedido: string, programas: readonly string[] = []): Divisao {
  const p = pedido.normalize("NFC").trim(), n = semAcento(p), so: Divisao = { partes: [p], restricao: "" };
  if (n.length !== p.length || p.length > 1500) return so;
  // Texto entre aspas é ditado: não se divide.
  const aspas = [...n.matchAll(/["“][^"”]*["”]/g)].map((m) => [m.index, m.index + m[0].length]);
  const cortes = [...n.matchAll(SEPARA)].filter((m) => !aspas.some(([a, b]) => m.index > a && m.index < b));
  const partes: string[] = [], restricoes: string[] = [];
  let inicio = 0, nega = false;
  const guardar = (fim: number) => { const t = p.slice(inicio, fim).trim().replace(/[.,;]+$/, ""); if (t) (nega ? restricoes : partes).push(!nega && listando ? `${listando} ${t}` : t); };
  let listando = "";
  for (let i = 0; i < cortes.length; i++) {
    const m = cortes[i], a = n.slice(inicio, m.index).trim(), depois = m.index + m[0].length, resto = n.slice(depois), forte = FORTE.test(m[0]);
    if (!a || /^\S+$/.test(a) && !listando) continue; // "abre aí o YouTube"
    const atual = listando ? `${listando} ${a}` : a, verbo = ABRIR.test(`${atual} `) ? "abre" : EM_LISTA.exec(`${atual} `)?.[1] ?? "";
    let corta = false, lista = "", negaAgora = false;
    if (NEGA.test(resto) || (/\bmas\s*$/.test(m[0]) && /^(?:nao|sem) /.test(resto))) corta = negaAgora = true;
    else if (VERBO.test(resto) || /^(?:maximiz|minimiz|fech)\w*[.!]?$|^deix\w* [^,;.]*\b(?:lado a lado|esquerda|direita)\b/.test(resto)) {
      const ditado = ESCREVER.test(atual);
      corta = !ditado || (/:/.test(atual) ? /[a-z]/.test(m[0].replace(/\be\b/g, "")) && forte : forte || !FIM_DO_TEXTO.test(resto));
    } else if (verbo && !nega) {
      // "abre X, Y e Z": o próximo pedaço é outro nome.
      const prox = resto.slice(0, (cortes[i + 1]?.index ?? n.length) - depois).trim(), nome = prox.replace(/^(?:o|a|os|as|meu|minha) /, "").replace(/ (?:na|no lado|pra|a) (?:esquerd[ao]|direit[ao])$/, "");
      const conhece = !!siteConhecido(nome) || !!acharNome(nome, programas);
      corta = nomeCurto(nome) && (verbo !== "abre" ? conhece : /^(?:o|a|os|as|meu|minha) /.test(prox) || conhece || (cortes.length > 1 && m[0].includes(",")));
      if (corta) lista = verbo;
    }
    if (!corta) continue;
    guardar(m.index); inicio = depois; listando = lista; nega = negaAgora;
  }
  guardar(p.length);
  const todas = partes.flatMap(emCadaLugar);
  if (todas.length < 2) return so;
  return { partes: juntarJogo(todas.map(fecharOQue)), restricao: restricoes.join("; ") };
}

/** "Abre o GeoGuessr e joga uma partida" é uma coisa só: quem cuida é o jogo. */
function juntarJogo(partes: string[]): string[] {
  const ehJogo = partes.map((t) => !!jogoDoPedido(t) || falaDeJogo(t)); let i = ehJogo.indexOf(true); if (i < 0) return partes;
  let f = i; while (ehJogo[f + 1]) f++;
  if (i > 0 && jogoDoPedido(`joga ${partes[i - 1]}`)) i--;
  return [...partes.slice(0, i), partes.slice(i, f + 1).join(" e "), ...partes.slice(f + 1)];
}

/** "E depois abre o YouTube", com uma tarefa andando: é mais uma, e não uma correção. Devolve as partes, ou null. Pura. */
export function acrescimo(texto: string, programas: readonly string[] = []): string[] | null {
  const t = texto.normalize("NFC").trim(), n = semAcento(t), m = RECADO.exec(n);
  if (!m || n.length !== t.length || !VERBO.test(n.slice(m[0].length))) return null;
  return dividir(t.slice(m[0].length), programas).partes;
}

export interface Feita { parte: string; r: Fim }
const DEU_ERRADO = /^(?:infelizmente )?(?:eu )?nao\b|\bainda nao apareceu\b|\bnao (?:achei|encontrei|consegui|esta instalad|existe|foi possivel|deu)\b/;
const falhou = (f: Feita): boolean => f.r.fim !== "feito" || DEU_ERRADO.test(semAcento(f.r.texto));
const PERGUNTA = /\?|^(?:o que|qual|quais|quant|quem|onde|quando|me (?:fala|diz|conta)|ve |veja|olha|le |leia|calcula|faz .*\d)/;
/** "a", "a e b", "a, b e c". */
const lista = (l: string[]): string => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
const semPonto = (t: string) => t.trim().replace(/[.\s]+$/, "");

/** O que aconteceu, sem repetir tudo: o que deu, as respostas e o que ficou faltando. Pura. */
export function resumir(feitas: Feita[], faltam: string[] = []): string {
  const boas = feitas.filter((f) => !falhou(f)), ruins = feitas.filter(falhou), sai: string[] = [];
  const abertos = boas.map((f) => ABRIR.exec(`${semAcento(f.parte)} `) && f.parte.replace(/^.*?\babr\S*\s+(?:a[ií] )?/i, ""));
  if (boas.length && abertos.every(Boolean)) sai.push(`Abri ${lista(abertos as string[])}.`);
  else if (boas.length > 3) { sai.push(`Pronto, fiz ${ruins.length || faltam.length ? `${boas.length} de ${feitas.length + faltam.length}` : `as ${boas.length} coisas`}.`); for (const f of boas) if (PERGUNTA.test(semAcento(f.parte))) sai.push(`${semPonto(f.r.texto)}.`); }
  else for (const f of boas) sai.push(`${semPonto(f.r.texto)}.`);
  for (const f of ruins) sai.push(`Não deu: ${semPonto(f.parte)} (${semPonto(f.r.texto)}).`);
  if (faltam.length) sai.push(`Faltou: ${lista(faltam)}.`);
  return [...new Set(sai)].join(" ").slice(0, 700);
}

/** Precisa do resultado da parte anterior ("pesquisa ele", "escreve o resultado")? */
const DEPENDE = /\b(ele|ela|isso|isto|esse|essa|nele|nela|la|o resultado|a resposta|o valor)\b/;

/** "Mas não envia" vai colado em quem escreve ou manda, onde as travas leem; num "abre X" só atrapalha. Pura. */
export const comRestricao = (parte: string, restricao: string): string => (restricao && !ABRIR.test(`${semAcento(parte)} `) ? `${parte}, mas ${restricao}` : parte);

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
async function trocarPronome(parte: string, feitas: Feita[], achar?: (palavra: string, parte: string, texto: string) => Promise<string>): Promise<string> {
  const limpa = semAcento(parte), m = NO_LUGAR.exec(limpa), fonte = feitas.filter((f) => !falhou(f)).map((f) => f.r.texto);
  if (!m || !fonte.length || limpa.length !== parte.length) return parte;
  const conta = /resultado|valor|total|isso/.test(m[2]) ? / = (-?[\d.,]*\d)\.?$/.exec(fonte.at(-1)!)?.[1] : "";
  const v = (conta || await achar?.(m[2], parte, fonte.slice(-3).join("\n")).catch(() => "") || "").trim().replace(/^["“']+|["”'.]+$/g, "");
  if (!v || v.length > 120 || !semAcento(fonte.join("\n")).includes(semAcento(v))) return parte;
  return `${parte.slice(0, m[1].length)}${v}${parte.slice(m[0].length)}`;
}

/** Uma parte por vez. `fila` pode crescer no meio. `desde`: o que já estava pronto antes de uma interrupção. */
export async function emPartes(o: {
  fila: string[]; restricao: string; feitas?: Feita[]; sinal: AbortSignal;
  fazer(parte: string, contexto: string, i: number): Promise<Fim>;
  andou?(i: number, total: number, parte: string): void;
  /** O que "ele" quer dizer, lido do que já ficou pronto. */
  achar?(palavra: string, parte: string, texto: string): Promise<string>;
}): Promise<{ fim: Fim; feitas: Feita[] }> {
  const feitas = o.feitas ?? [];
  for (let i = feitas.length; i < o.fila.length; i++) {
    let parte = o.fila[i]; const total = o.fila.length;
    if (o.sinal.aborted) return { feitas, fim: { fim: "parado", texto: "Parei." } };
    const antes = feitas[i - 1];
    if (antes && falhou(antes) && DEPENDE.test(semAcento(parte))) { feitas.push({ parte, r: { fim: "erro", texto: "dependia da anterior" } }); continue; }
    parte = await trocarPronome(parte, feitas, o.achar);
    o.andou?.(i, total, parte);
    const r = await o.fazer(parte, total > 1 ? contexto(feitas, i, total, o.restricao) : "", i);
    if (r.fim === "parado") return { feitas, fim: total > 1 && feitas.length ? { fim: "parado", texto: `${semPonto(r.texto)}. ${resumir(feitas, o.fila.slice(i))}` } : r };
    feitas.push({ parte, r });
  }
  if (feitas.length === 1) return { feitas, fim: feitas[0].r };
  return { feitas, fim: { fim: feitas.every(falhou) ? "erro" : "feito", texto: resumir(feitas) } };
}
