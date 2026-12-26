import { semAcento } from "../texto";
import type { Elemento, Foto } from "./tipos";

/**
 * O texto que o leitor do Windows acha na foto (26/12). Jogo e programa desenhado à mão não contam ao
 * Windows que botões têm; com isto o que está escrito vira alvo com nome e lugar, na hora e sem IA.
 */
export interface Lido { w: number; h: number; /** Cada linha: [palavra, x, y, largura, altura]. */ linhas: [string, number, number, number, number][][] }
export const TIPO_LIDO = "Texto na foto";
const MAX = 70;

/** As palavras viram pedaços com nome: um vão largo separa dois botões da mesma linha. Pura. */
export function juntarPalavras(lido: Lido, foto: Pick<Foto, "w" | "h">, primeiro = 1): Elemento[] {
  const kx = foto.w / (lido.w || 1), ky = foto.h / (lido.h || 1), r: Elemento[] = [];
  for (const linha of lido.linhas ?? []) {
    let atual: typeof linha = [];
    const fechar = (): void => {
      const nome = atual.map((p) => p[0]).join(" ").trim();
      // Uma letra solta quase sempre é um ícone mal lido.
      if (nome.replace(/[^\p{L}\p{N}]/gu, "").length > 1 || /^\d$/.test(nome)) {
        const l = Math.min(...atual.map((p) => p[1])), t = Math.min(...atual.map((p) => p[2])), d = Math.max(...atual.map((p) => p[1] + p[3])), b = Math.max(...atual.map((p) => p[2] + p[4]));
        r.push({ id: primeiro + r.length, tipo: TIPO_LIDO, nome: nome.slice(0, 90), l: Math.round(l * kx), t: Math.round(t * ky), w: Math.round((d - l) * kx), h: Math.round((b - t) * ky), x: Math.round(((l + d) / 2) * kx), y: Math.round(((t + b) / 2) * ky) });
      }
      atual = [];
    };
    for (const p of linha) {
      const a = atual[atual.length - 1];
      if (a && p[1] - (a[1] + a[3]) > 1.4 * Math.max(a[4], p[4])) fechar();
      atual.push(p);
    }
    fechar();
  }
  return r.slice(0, MAX);
}

/**
 * Vale a pena ler a foto? Só quando o programa quase não diz o que tem na tela. Em jogo não: com a lista
 * na frente ele esquece o que não tem texto (a lupa, os quadros); lá a leitura só acerta a mira. Pura.
 */
export const precisaLer = (elementos: Elemento[], cena: boolean): boolean => !cena && elementos.filter((e) => !e.coberto && e.nome).length <= 6;

const ENFEITE = /\b(?:o|a|os|as|de|do|da|no|na|em|com|que|botao|aba|opcao|item|menu|texto|palavra|escrito|escrita|quadro|cartao|chamad[oa]|diz)\b/g;
/**
 * "O botão EQUIPAR" está escrito na foto num lugar só: a mira é ali, sem perguntar à IA. Campo e ícone
 * ficam com ela, e palavra repetida também. Pura.
 */
export function miraPeloTexto(oque: string, lidos: Elemento[]): Elemento | null {
  if (/\b(?:campo|caixa|icone|lupa|seta|imagem|foto|ao lado|abaixo|acima|embaixo|dentro)\b/.test(semAcento(oque))) return null;
  const so = (t: string): string => semAcento(t).replace(/[^\p{L}\p{N}]+/gu, " ").trim(), entre = /["“'‘]([^"”'’]+)["”'’]/.exec(oque)?.[1];
  const limpo = (t: string): string => so(semAcento(t).replace(ENFEITE, " ")), quero = limpo(entre ?? oque);
  const bate = quero.length > 2 ? lidos.filter((e) => limpo(e.nome) === quero) : [];
  return bate.length === 1 ? bate[0] : null;
}

/** O que foi lido e ainda não estava na lista. Pura. */
export function somarLidos(elementos: Elemento[], lidos: Elemento[]): Elemento[] {
  const ja = new Set(elementos.map((e) => semAcento(e.nome).trim())), id = Math.max(0, ...elementos.map((e) => e.id));
  return [...elementos, ...lidos.filter((e) => !ja.has(semAcento(e.nome).trim())).map((e, i) => ({ ...e, id: id + 1 + i }))];
}
