import { aprenderFundo, contornos, silhueta, type Fundo, type Grade, type Imagem } from "./grade";

/**
 * As peças de xadrez de qualquer tema (24/12). Para seguir a partida basta saber se cada casa está vazia,
 * com peça clara ou com peça escura: as regras dizem o resto. O nome das peças só é preciso uma vez, e
 * sai do lugar de cada uma no começo do jogo; a IA só entra quando o lugar não responde.
 */
export type Casa = "." | "b" | "p" | null;
type Cor3 = [number, number, number];
const longe = (a: Cor3, b: Cor3): number => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const luz = (c: Cor3): number => c[0] * 0.11 + c[1] * 0.59 + c[2] * 0.3;
/** Peça toma mais da metade da altura da casa; a bolinha que marca lance possível, não. */
const ALTURA = 17;
const FUNDO = "rnbqkbnr", FRENTE = "RNBQKBNR";
/** Os temas já vistos com certeza: servem para uma partida pega no meio. */
const vistas: { s: Int16Array; v: string }[][] = [];
export const esquecerTemas = (): void => { vistas.length = 0; };

export class Pecas {
  readonly fundo: Fundo;
  private claras: Cor3 = [230, 230, 230];
  private escuras: Cor3 = [40, 40, 40];
  /** O que há em cada casa na primeira foto, na ordem da tela. */
  readonly casas: Casa[];
  /** As brancas estão embaixo. */
  readonly brancas: boolean;
  private readonly cs: Int16Array[];

  constructor(im: Imagem, readonly g: Grade) {
    this.fundo = aprenderFundo(im, g);
    const s = Array.from({ length: 64 }, (_, i) => silhueta(im, g, i, this.fundo)); this.cs = s.map((x) => x.borda);
    const cheias = s.flatMap(({ cor, altura }) => (altura >= ALTURA ? [{ c: cor }] : []));
    if (cheias.length > 1) {
      // Dois grupos de cor, seja qual for o tema; o mais claro são as brancas.
      const ord = [...cheias].sort((a, b) => luz(a.c) - luz(b.c)); this.escuras = ord[0].c; this.claras = ord[ord.length - 1].c;
      for (let k = 0; k < 6; k++) for (const lado of ["claras", "escuras"] as const) {
        const l = cheias.filter((x) => (longe(x.c, this.claras) < longe(x.c, this.escuras)) === (lado === "claras")); if (l.length) this[lado] = [0, 1, 2].map((c) => l.reduce((s, x) => s + x.c[c], 0) / l.length) as Cor3;
      }
      if (luz(this.claras) < luz(this.escuras)) [this.claras, this.escuras] = [this.escuras, this.claras];
    }
    this.casas = this.ler(im);
    const linha = (v: Casa) => { const l = this.casas.flatMap((x, i) => (x === v ? [i >> 3] : [])); return l.reduce((a, b) => a + b, 0) / (l.length || 1); };
    this.brancas = linha("b") >= linha("p");
  }
  ler(im: Imagem): Casa[] {
    return Array.from({ length: 64 }, (_, i) => {
      const { cor, altura } = silhueta(im, this.g, i, this.fundo); if (altura < ALTURA) return ".";
      const a = longe(cor, this.claras), b = longe(cor, this.escuras);
      return Math.min(a, b) > Math.max(a, b) * 0.8 ? null : a < b ? "b" : "p";
    });
  }
  /** Serve para jogar: duas cores bem separadas e uma quantidade de peças que existe. */
  get valida(): boolean {
    const b = this.casas.filter((x) => x === "b").length, p = this.casas.filter((x) => x === "p").length;
    return !this.casas.includes(null) && b >= 1 && p >= 1 && b <= 16 && p <= 16 && longe(this.claras, this.escuras) > 60;
  }
  /** Da visão das brancas: índice 0 é a8. */
  private de(i: number): number { return this.brancas ? i : 63 - i; }
  /** O nome de cada peça, na visão das brancas, só pelo lugar e pela semelhança. `null`: não dá para ter certeza. */
  nomes(): string[] | null {
    const c = Array.from({ length: 64 }, (_, i) => this.casas[this.de(i)]), s = Array.from({ length: 64 }, (_, i) => this.cs[this.de(i)]), r: string[] = c.map((x) => (x === "." ? "." : ""));
    const certo = c.every((x, i) => x === (i < 16 ? "p" : i > 47 ? "b" : ".")) || (["p", "b"] as const).every((lado) => {
      const o = lado === "p" ? 0 : 56, tem = (k: number) => c[o + k] === lado, d = (a: number, b: number) => contornos(s[o + a], s[o + b]);
      // Sem o rei no lugar, ou com jeito de roque, a primeira fileira não diz mais quem é quem.
      if (!tem(4) || (!tem(7) && tem(6)) || (!tem(0) && tem(2) && !tem(1)) || [0, 1, 2, 3, 4, 5, 6, 7].filter(tem).length < 5) return false;
      return [[0, 7], [1, 6], [2, 5]].every(([a, b]) => !tem(a) || !tem(b) || [1, 2, 3, 4, 5, 6, 0, 7].every((k) => k === a || k === b || !tem(k) || d(a, b) < Math.max(d(a, k), d(b, k))));
    });
    if (certo) {
      const casa = (i: number): string => (i < 8 && c[i] === "p" ? FUNDO[i] : i >= 56 && c[i] === "b" ? FRENTE[i - 56] : i >= 8 && i < 16 && c[i] === "p" ? "p" : i >= 48 && i < 56 && c[i] === "b" ? "P" : "");
      const base = c.flatMap((_, i) => (casa(i) ? [{ s: s[i], v: casa(i), i }] : [])); for (const x of base) r[x.i] = x.v;
      if (this.completar(r, c, s, base)) { vistas.unshift(base.map(({ s: a, v }) => ({ s: a, v }))); vistas.length = Math.min(vistas.length, 6); return r; }
    }
    for (const v of vistas) { const t = c.map((x) => (x === "." ? "." : "")); if (this.completar(t, c, s, v)) return t; }
    return null;
  }
  /** Dá às peças fora do lugar o nome da mais parecida. Falha se alguma ficar em dúvida ou a conta não existir. */
  private completar(r: string[], c: Casa[], s: Int16Array[], base: { s: Int16Array; v: string }[]): boolean {
    for (let i = 0; i < 64; i++) {
      if (r[i]) continue;
      const perto = new Map<string, number>(); for (const b of base) if ((b.v < "a") === (c[i] === "b")) perto.set(b.v, Math.min(perto.get(b.v) ?? Infinity, contornos(s[i], b.s)));
      const [a, b] = [...perto].sort((x, y) => x[1] - y[1]); if (!a || a[1] > 3 || (b && a[1] > b[1] * 0.75)) return false;
      r[i] = a[0];
    }
    return contaExiste(r);
  }
  /** As casas com peça, na ordem da tela, para a IA dizer os nomes. */
  get ocupadas(): number[] { return this.casas.flatMap((x, i) => (x === "." ? [] : [i])); }
  /** Junta o nome que a IA deu com a cor que a foto mostra. */
  comNomes(nome: (i: number) => string | undefined): string[] | null {
    const r = Array.from({ length: 64 }, (_, i) => { const k = this.de(i), x = this.casas[k]; if (x === ".") return "."; const n = nome(k); return !n ? "" : x === "b" ? n : n.toLowerCase(); });
    return r.every(Boolean) && contaExiste(r) ? r : null;
  }
}
/** Um rei de cada, no máximo oito peões, nenhum na ponta. */
function contaExiste(r: string[]): boolean {
  const n = (v: string) => r.filter((x) => x === v).length;
  if (n("K") !== 1 || n("k") !== 1 || r.some((x, i) => (i < 8 || i > 55) && x.toLowerCase() === "p")) return false;
  return ["", "x"].every((l) => { const f = (v: string) => n(l ? v.toLowerCase() : v), p = f("P"); return p <= 8 && Math.max(0, f("Q") - 1) + Math.max(0, f("R") - 2) + Math.max(0, f("B") - 2) + Math.max(0, f("N") - 2) <= 8 - p; });
}
