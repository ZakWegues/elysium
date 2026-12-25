import { semAcento } from "../texto";
import { loginDe } from "./login";
import { corrigirFala, ESCREVER, nomeConhecido, VERBO } from "./partes";

const ABERTURA = /^(?:(?:ei|oi|o|e ai|mano|cara|vei|po|ow|lume|por favor|pfvr?|por gentileza|bora|vamos|entao|tem como|da pra|(?:vc |voce |tu )?(?:consegue|pode|poderia|podia)|(?:me )?ajud\w* a|(?:eu )?(?:quero|queria|preciso|gostaria)(?: que)?)(?: (?:vc|voce|tu))?[, ]+)+/;
const SOBRA = /(?:[, ]+(?:ai|ae|pfvr?|por favor|por gentileza|rapidao|rapidinho|pra mim|para mim|valeu|vlw|mano|cara|lume|blz|beleza|ne|viu))+[?!. ]*$/;
const DESISTIU = /(?:,| nao,?) ?(?:nao,? |ah,? )*(?:deixa(?: pra la| quieto| isso)?|esquece(?: isso)?|nao precisa(?: mais)?)[.!]*$/;

/**
 * O pedido sem o que é só jeito de falar: "ô mano, tem como abrir o Paint aí?" vira "abrir o Paint", e
 * "mata o Discord", "fecha o Discord". O texto que ele dita nunca é tocado. Pura.
 */
export function enxugar(pedido: string, programas: readonly string[] = []): string {
  let p = pedido.normalize("NFC").trim(), n = semAcento(p); if (n.length !== p.length || !p || loginDe(p)) return pedido;
  const cortar = (de: number, ate = p.length) => { p = p.slice(de, ate).trim(); n = semAcento(p); }, trocar = (tira: number, poe: string) => { p = `${poe}${p.slice(tira)}`; n = semAcento(p); };
  const conhece = (x: string) => nomeConhecido(x.replace(/^(?:o|a|os|as|meu|minha|esse|essa) /, "").replace(/[?!. ]+$/, ""), programas);
  const abre = ABERTURA.exec(n)?.[0].length ?? 0;
  // "Quero ver um vídeo de gato no YouTube": é para pôr um.
  const ver = /^(?:ver|assistir) (?=(?:um |uns |o |algum )?(?:videos?|clipes?|trailers?)\b.* no (?:youtube|yt)\b)/.exec(n.slice(abre)); if (ver) trocar(abre + ver[0].length, "coloca ");
  else if (abre && (VERBO.test(n.slice(abre)) || /^(?:me )?(?:abr|fech|pesqui[sz]|inici|rod|execut|mat|print)\w* \S/.test(n.slice(abre)))) cortar(abre);
  const me = /^me (?=(?:abr|fech|minimiz|maximiz)\w* )/.exec(n); if (me) cortar(me[0].length);

  if (!ESCREVER.test(n) && DESISTIU.test(n) && VERBO.test(n)) return "deixa pra lá";
  p = corrigirFala(p); n = semAcento(p);
  const ditado = /(?:^|[ ,])(?:escrev|digit|anot|mand|respond|envi|diz|fal[ae]|avis)/.test(n) || /["“”]/.test(p);
  if (!ditado) { const s = SOBRA.exec(n); if (s && s.index > 0 && !/^(?:para|espera)$/.test(n.slice(0, s.index))) cortar(0, s.index); }

  // O verbo torto, só quando o que vem depois é um nome que ele conhece.
  const v = /^(\w+) (?:(?:ai|la|aqui) (?=\S))?/.exec(n); if (!v) return p;
  const resto = n.slice(v[0].length);
  if (/^pesqui[sz]\w*$/.test(v[1]) || /^p[ei]squi?z?s?a$/.test(v[1])) trocar(v[0].length, "pesquisa ");
  else if (/^abri$|^abriss?e$/.test(v[1]) && conhece(resto) || /^(?:inici|rod|execut)\w*$/.test(v[1]) && conhece(resto)) trocar(v[0].length, "abre ");
  else if (/^(?:mat[ae]r?|finaliz\w*|derrub\w*)$/.test(v[1]) && conhece(resto)) trocar(v[0].length, "fecha ");
  else if (/^(?:abr|fech|tir|toc|procur|busc|lig|deslig|acend)\w*$/.test(v[1]) && / (?:ai|la|aqui) $/.test(v[0])) trocar(v[0].length, `${p.slice(0, v[1].length)} `);
  // "Joga no Google quanto falta pro Natal".
  const joga = /^(?:joga|jogar|da um google|coloca|bota) (?:no google|em|sobre) (?!e )(?=\S)/.exec(n);
  if (joga && /google/.test(joga[0])) p = `pesquisa ${p.slice(joga[0].length)} no google`;
  if (/^abr/.test(n)) {
    const outra = / (?:em|n)(?:uma)? ?(?:outra|nova)(?: nova)? (?:aba|guia)[.!]?$/.exec(n); if (outra) cortar(0, outra.index);
    const denovo = /^abr\w* (?:o |a )?(.+?) (?:de novo|outra vez|novamente|dnv)[.!]?$/.exec(n); if (denovo && conhece(denovo[1])) cortar(0, n.search(/ (?:de novo|outra vez|novamente|dnv)[.!]?$/));
  }
  return p;
}
