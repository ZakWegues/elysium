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
export const precisaLer = (elementos: Elemento[], cena: boolean): boolean => !cena && elementos.filter((e) => !e.coberto && !SEM_NOME.test(e.nome.trim())).length <= 6;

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

export const SEM_NOME = /^(?:bot[aã]o sem nome|campo de texto|)$/;
/**
 * Dez botões "Editar", ou um ícone sem nome: na lista são iguais, e só a foto dizia qual é qual. Cada um
 * ganha o que está escrito do lado ou logo acima dele (`perto`), como a pessoa faz ao olhar. Pura.
 */
export function situar(todos: Elemento[], tela?: { w: number; h: number }): void {
  const chave = (e: Elemento) => (SEM_NOME.test(e.nome.trim()) ? `|${e.tipo}` : semAcento(e.nome).trim()), grupos = new Map<string, Elemento[]>();
  for (const e of todos) if (e.tipo !== "Text" && e.w > 0) grupos.set(chave(e), [...(grupos.get(chave(e)) ?? []), e]);
  for (const [nome, grupo] of grupos) {
    if (grupo.length < 2 && !nome.startsWith("|")) continue;
    const outros = todos.filter((c) => c.w > 0 && c.nome.trim().length > 1 && c.nome.length <= 90 && !SEM_NOME.test(c.nome.trim()) && chave(c) !== nome);
    for (const e of grupo) {
      const livre = outros.filter((c) => !(c.l <= e.l && c.t <= e.t && c.l + c.w >= e.l + e.w && c.t + c.h >= e.t + e.h));
      const naLinha = livre.filter((c) => Math.abs(c.y - e.y) <= Math.min(30, Math.max(c.h, e.h) / 2));
      const esquerda = naLinha.filter((c) => c.l + c.w <= e.l + 5).sort((a, b) => b.l - a.l).slice(0, 3).reverse();
      const acima = livre.filter((c) => c.t + c.h <= e.t + 5 && e.t - c.t - c.h <= 160 && Math.min(c.l + c.w, e.l + e.w) > Math.max(c.l, e.l)).sort((a, b) => b.t - a.t).slice(0, 2).reverse();
      const direita = naLinha.filter((c) => c.l >= e.l + e.w - 5).sort((a, b) => a.l - b.l).slice(0, 1);
      const escrito = [esquerda, acima, direita].find((l) => l.length)?.map((c) => c.nome.trim().slice(0, 40)).join(", ") ?? "";
      const lugar = tela && `no ${e.y < tela.h / 3 ? "alto" : e.y > (tela.h * 2) / 3 ? "pé" : "meio"}, ${e.x < tela.w / 3 ? "à esquerda" : e.x > (tela.w * 2) / 3 ? "à direita" : "no centro"}`;
      e.perto = escrito ? `perto de "${escrito.replace(/"/g, "'")}"` : lugar;
    }
    // Continuou igual (uma lista sem nada escrito do lado): vale a ordem.
    const ordem = [...grupo].sort((a, b) => a.t - b.t || a.l - b.l), lugares = ordem.map((e) => e.perto ?? "");
    ordem.forEach((e, i) => { if (lugares.filter((p) => p === lugares[i]).length > 1) e.perto = `${i + 1}º${lugares[i] && `: ${lugares[i]}`}`; });
  }
}

/** O que foi lido e ainda não estava na lista. Pura. */
export function somarLidos(elementos: Elemento[], lidos: Elemento[]): Elemento[] {
  const ja = new Set(elementos.map((e) => semAcento(e.nome).trim())), id = Math.max(0, ...elementos.map((e) => e.id));
  return [...elementos, ...lidos.filter((e) => !ja.has(semAcento(e.nome).trim())).map((e, i) => ({ ...e, id: id + 1 + i }))];
}
