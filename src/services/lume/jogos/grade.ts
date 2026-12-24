/**
 * Lê tabuleiros na foto da tela sem depender da IA a cada lance: acha as linhas da grade pelos
 * pixels e reconhece cada casa comparando com as que já viu. A IA só diz o nome do que é novo.
 */
/** Pixels em BGRA, como o Electron entrega. */
export interface Imagem { w: number; h: number; px: Uint8Array | Buffer }
export interface Grade { x: number; y: number; w: number; h: number; col: number; lin: number }

export const centro = (g: Grade, casa: number): { x: number; y: number } => ({ x: g.x + ((casa % g.col) + 0.5) * (g.w / g.col), y: g.y + (Math.floor(casa / g.col) + 0.5) * (g.h / g.lin) });

/** Quanto a cor muda de uma coluna (ou linha) para a vizinha, dentro de uma faixa. */
function perfil(im: Imagem, deitado: boolean, a0: number, a1: number, b0: number, b1: number): Float64Array {
  const n = deitado ? im.w : im.h, s = new Float64Array(n), passo = Math.max(1, Math.floor((b1 - b0) / 160)), dx = deitado ? 4 : im.w * 4;
  for (let i = Math.max(1, a0); i < Math.min(n, a1); i++) {
    let t = 0, q = 0;
    for (let j = b0; j < b1; j += passo) {
      const k = (deitado ? j * im.w + i : i * im.w + j) * 4, m = k - dx;
      t += Math.min(60, Math.abs(im.px[k] - im.px[m]) + Math.abs(im.px[k + 1] - im.px[m + 1]) + Math.abs(im.px[k + 2] - im.px[m + 2])); q++;
    }
    s[i] = t / q;
  }
  return s;
}
/** A melhor sequência de n+1 linhas a distâncias iguais. */
function encaixar(p: Float64Array, n: number, de: number, ate: number, cMin: number, cMax: number): { x: number; c: number; nota: number } {
  const pico = (v: number) => { const i = Math.round(v); return Math.max(p[i - 1] ?? 0, p[i] ?? 0, p[i + 1] ?? 0); };
  let r = { x: de, c: cMin, nota: -1 };
  for (let c = cMin; c <= cMax; c += 0.5) for (let x = Math.max(0, de); x + c * n < p.length && x <= ate; x++) {
    let s = 0, menor = 1e9; for (let k = 0; k <= n; k++) { const v = pico(x + c * k); s += v; if (k && k < n) menor = Math.min(menor, v); }
    const nota = s / (n + 1) + menor; if (nota > r.nota) r = { x, c, nota };
  }
  return r;
}
/** Ajusta um lugar aproximado (da IA) às linhas de verdade. */
export function ajustarGrade(im: Imagem, g: Grade, folga = 0.1): Grade & { nota: number } {
  const cx = g.w / g.col, cy = g.h / g.lin, fx = Math.max(6, g.w * folga), fy = Math.max(6, g.h * folga), lim = (v: number, m: number) => Math.max(0, Math.min(m, Math.round(v)));
  const h = encaixar(perfil(im, true, lim(g.x - fx - 2, im.w), lim(g.x + g.w + fx * 2, im.w), lim(g.y + cy * 0.2, im.h), lim(g.y + g.h - cy * 0.2, im.h)), g.col, lim(g.x - fx, im.w), lim(g.x + fx, im.w), cx * (1 - folga), cx * (1 + folga));
  const v = encaixar(perfil(im, false, lim(g.y - fy - 2, im.h), lim(g.y + g.h + fy * 2, im.h), lim(g.x + cx * 0.2, im.w), lim(g.x + g.w - cx * 0.2, im.w)), g.lin, lim(g.y - fy, im.h), lim(g.y + fy, im.h), cy * (1 - folga), cy * (1 + folga));
  return { ...g, x: h.x, w: h.c * g.col, y: v.x, h: v.c * g.lin, nota: Math.min(h.nota, v.nota) };
}
interface Sequencia { x: number; c: number; n: number; f: number }
/** As melhores sequências de linhas a distâncias iguais. `f`: quanto as linhas se destacam do meio das casas. */
function sequencias(p: Float64Array, cMin: number, cMax: number): Sequencia[] {
  const ord = [...p].sort((a, b) => b - a), corte = Math.max(4, ord[Math.min(12, ord.length - 1)] * 0.4), pico = (v: number) => { const i = Math.round(v); return Math.max(p[i - 1] ?? 0, p[i] ?? 0, p[i + 1] ?? 0); };
  const sai: Sequencia[] = [];
  for (let c = cMin; c <= cMax; c += 0.5) {
    let r: Sequencia | null = null;
    for (let x = 0; x < p.length - c * 5; x++) {
      if (p[x] < corte || pico(x - c) > corte) continue;
      let n = 0, linhas = p[x], meios = 0; while (x + c * (n + 1) < p.length && pico(x + c * (n + 1)) > corte) { n++; linhas += pico(x + c * n); meios += Math.max(pico(x + c * (n - 0.5)), pico(x + c * (n - 0.3)), pico(x + c * (n - 0.7))); }
      if (n < 5) continue;
      const f = linhas / (n + 1) - meios / n; if (f > 3 && (!r || f * n > r.f * r.n)) r = { x, c, n, f };
    }
    if (r) sai.push(r);
  }
  return sai.sort((a, b) => b.f * b.n - a.f * a.n);
}
/** Um quadriculado qualquer (campo minado), sem ajuda. */
export function acharQuadriculado(im: Imagem): Grade | null {
  // Por pedaços da tela: menus e textos fortes não escondem as linhas do tabuleiro.
  let melhor: Grade | null = null; const area = (g: Grade | null) => (g ? g.w * g.h : 0);
  for (const f of [1, 0.6, 0.35]) for (let y = 0; y <= 1 - f + 0.01; y += f / 3) for (let x = 0; x <= 1 - f + 0.01; x += f / 3) {
    const g = quadriculadoEm(im, Math.round(x * im.w), Math.round(y * im.h), Math.round((x + f) * im.w), Math.round((y + f) * im.h)); if (area(g) > area(melhor) * 1.05) melhor = g;
  }
  return melhor;
}
function quadriculadoEm(im: Imagem, x0: number, y0: number, x1: number, y1: number): Grade | null {
  x1 = Math.min(im.w, x1); y1 = Math.min(im.h, y1); let melhor: Grade | null = null, m = 0;
  for (const a of sequencias(perfil(im, true, x0, x1, y0, y1), 15, 110).slice(0, 6)) {
    const v = sequencias(perfil(im, false, y0, y1, Math.round(a.x), Math.round(a.x + a.c * a.n)), a.c * 0.97, a.c * 1.03)[0]; if (!v) continue;
    const h = sequencias(perfil(im, true, x0, x1, Math.round(v.x), Math.round(v.x + v.c * v.n)), v.c * 0.97, v.c * 1.03)[0]; if (!h) continue;
    const nota = Math.min(h.f, v.f) * Math.sqrt(h.n * v.n) * h.c; if (nota > m) { m = nota; melhor = { x: h.x, y: v.x, w: h.c * h.n, h: v.c * v.n, col: h.n, lin: v.n }; }
  }
  return melhor && ajustarGrade(im, aparar(im, melhor), 0.02);
}
/** A moldura do jogo também faz linha: a fila da ponta só fica se as divisões entre casas passam por ela como passam nas outras. */
function aparar(im: Imagem, g: Grade): Grade {
  let { x, y, w, h, col, lin } = g; const cw = w / col, ch = h / lin;
  const forca = (deitado: boolean, k: number): number => {
    const p = deitado ? perfil(im, true, Math.round(x), Math.round(x + w), Math.round(y + (k + 0.2) * ch), Math.round(y + (k + 0.8) * ch)) : perfil(im, false, Math.round(y), Math.round(y + h), Math.round(x + (k + 0.2) * cw), Math.round(x + (k + 0.8) * cw));
    const n = deitado ? col : lin, o = deitado ? x : y, c = deitado ? cw : ch; let t = 0;
    for (let i = 1; i < n; i++) { const q = Math.round(o + i * c); t += Math.max(p[q - 1] ?? 0, p[q] ?? 0, p[q + 1] ?? 0); }
    return t / (n - 1);
  };
  for (const deitado of [true, false]) {
    const f = Array.from({ length: deitado ? lin : col }, (_, k) => forca(deitado, k)), meio = [...f].sort((a, b) => a - b)[f.length >> 1] * 0.4;
    let a = 0, b = f.length; while (b - a > 5 && f[a] < meio) a++; while (b - a > 5 && f[b - 1] < meio) b--;
    if (deitado) { y += a * ch; lin = b - a; h = lin * ch; } else { x += a * cw; col = b - a; w = col * cw; }
  }
  return { x, y, w, h, col, lin };
}
/** As casas são quadradas: se o lugar aproximado perdeu uma linha ou coluna, tenta completar para cada lado e fica com o que casa melhor com as linhas. */
export function endireitarGrade(im: Imagem, g: Grade): Grade | null {
  const cw = g.w / g.col, ch = g.h / g.lin, tentativas: Grade[] = [g];
  if (Math.abs(cw - ch) > Math.min(cw, ch) * 0.05) for (const f of [0, 0.5, 1]) {
    const h = cw * g.lin, w = ch * g.col; tentativas.push({ ...g, y: g.y + (g.h - h) * f, h }, { ...g, x: g.x + (g.w - w) * f, w });
  }
  const boas = tentativas.map((t) => ajustarGrade(im, t, 0.12)).filter((t) => Math.abs(t.w / t.col - t.h / t.lin) < (t.w / t.col) * 0.06 && t.x >= 0 && t.y >= 0);
  return boas.sort((a, b) => b.nota - a.nota)[0] ?? null;
}
/** A peça é clara ou escura? Conta o que não é fundo. */
export const ehClara = (s: Float32Array): boolean => { let t = 0; for (const v of s) t += v > 150 ? 1 : v < 106 ? -1 : 0; return t > 0; };

type Cor3 = [number, number, number];
/** A cor do fundo da casa: a mais comum perto dos cantos. */
export function corDoFundo(im: Imagem, g: Grade, casa: number): Cor3 {
  const cw = g.w / g.col, ch = g.h / g.lin, x0 = g.x + (casa % g.col) * cw, y0 = g.y + Math.floor(casa / g.col) * ch, r: number[][] = [[], [], []];
  for (const [fx, fy] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9], [0.1, 0.5], [0.9, 0.5], [0.5, 0.08]]) {
    const k = (Math.min(im.h - 1, Math.round(y0 + ch * fy)) * im.w + Math.min(im.w - 1, Math.round(x0 + cw * fx))) * 4;
    for (let i = 0; i < 3; i++) r[i].push(im.px[k + i]);
  }
  return r.map((v) => v.sort((a, b) => a - b)[3]) as Cor3;
}
const longe = (a: ArrayLike<number>, b: ArrayLike<number>): number => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };

/** Acha um tabuleiro xadrezado (8x8, duas cores alternadas) na tela, sem ajuda. */
export function acharXadrezado(im: Imagem): Grade | null {
  const bom = (g: Grade): number => {
    const cs = Array.from({ length: 64 }, (_, i) => corDoFundo(im, g, i)), par = cs.filter((_, i) => ((i >> 3) + i) % 2 === 0), impar = cs.filter((_, i) => ((i >> 3) + i) % 2);
    const meio = (l: Cor3[]) => [0, 1, 2].map((k) => l.map((c) => c[k]).sort((a, b) => a - b)[l.length >> 1]), a = meio(par), b = meio(impar);
    if (longe(a, b) < 12) return 0;
    return (par.filter((c) => longe(c, a) < longe(c, b)).length + impar.filter((c) => longe(c, b) < longe(c, a)).length) / 64;
  };
  // Procura numa cópia pequena, onde é rápido, e acerta na foto inteira.
  const f = Math.max(1, Math.round(im.w / 480)), w = Math.floor(im.w / f), h = Math.floor(im.h / f), px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = (y * f * im.w + x * f) * 4; for (let k = 0; k < 3; k++) px[a + k] = im.px[b + k]; }
  const pq: Imagem = { w, h, px }; let melhor: Grade | null = null, m = 0;
  for (let c = Math.floor(h / 8); c >= 14; c--) {
    const lado = c * 8, passo = Math.max(1, Math.floor(c / 5));
    for (let y = 0; y + lado <= h; y += passo) for (let x = 0; x + lado <= w; x += passo) {
      const cor = (l: number, k: number) => { const i = (Math.floor(y + (l + 0.12) * c) * w + Math.floor(x + (k + 0.12) * c)) * 4; return [px[i], px[i + 1], px[i + 2]]; };
      const a = cor(3, 3), b = cor(3, 4); // o meio costuma estar vazio
      if (longe(a, b) < 12 || longe(cor(4, 4), a) > 8 || longe(cor(4, 3), b) > 8 || longe(cor(2, 2), a) > longe(cor(2, 2), b) || longe(cor(5, 2), b) > longe(cor(5, 2), a)) continue;
      const g = { x, y, w: lado, h: lado, col: 8, lin: 8 }, n = bom2(pq, g, bom);
      if (n > m + 0.02) { m = n; melhor = g; }
    }
    if (m > 0.97) break;
  }
  if (!melhor || m < 0.86) return null;
  const g = ajustarGrade(im, { ...melhor, x: melhor.x * f, y: melhor.y * f, w: melhor.w * f, h: melhor.h * f }, 0.09);
  return Math.abs(g.w - g.h) < g.w * 0.03 ? g : null;
  function bom2(_i: Imagem, q: Grade, fn: (x: Grade) => number): number { const guarda = im; im = _i; try { return fn(q); } finally { im = guarda; } }
}

const N = 18;
/** O desenho da casa em 18x18. O que tem a cor do fundo vira cinza, para a peça ser igual em casa clara ou escura (`comFundo`: a cor do fundo conta). */
export function assinatura(im: Imagem, g: Grade, casa: number, comFundo = false): Float32Array {
  const cw = g.w / g.col, ch = g.h / g.lin, x0 = g.x + (casa % g.col) * cw, y0 = g.y + Math.floor(casa / g.col) * ch, s = new Float32Array(N * N * 3), f = comFundo ? null : corDoFundo(im, g, casa);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const xa = x0 + cw * (0.12 + (0.76 * j) / N), ya = y0 + ch * (0.12 + (0.76 * i) / N), pw = (cw * 0.76) / N, ph = (ch * 0.76) / N; let q = 0; const t = [0, 0, 0];
    for (let y = Math.floor(ya); y <= ya + ph; y += Math.max(1, Math.floor(ph / 2))) for (let x = Math.floor(xa); x <= xa + pw; x += Math.max(1, Math.floor(pw / 2))) {
      if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue; const k = (y * im.w + x) * 4, fundo = f && Math.abs(im.px[k] - f[0]) + Math.abs(im.px[k + 1] - f[1]) + Math.abs(im.px[k + 2] - f[2]) < 36;
      for (let c = 0; c < 3; c++) t[c] += fundo ? 128 : im.px[k + c]; q++;
    }
    for (let c = 0; c < 3; c++) s[(i * N + j) * 3 + c] = t[c] / (q || 1);
  }
  return s;
}
/** Quanto da casa é desenho, e não fundo. */
export const tinta = (v: Float32Array): number => { let s = 0; for (let i = 0; i < v.length; i++) s += Math.abs(v[i] - 128); return s / v.length; };
/** Diferença entre duas casas, aceitando um pixel de desvio. */
export function diferenca(a: Float32Array, b: Float32Array, comFundo = false): number {
  let m = Infinity;
  for (const [dy, dx] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
    let s = 0, q = 0;
    for (let i = Math.max(0, dy); i < N + Math.min(0, dy); i++) for (let j = Math.max(0, dx); j < N + Math.min(0, dx); j++) for (let c = 0; c < 3; c++) { s += Math.abs(a[(i * N + j) * 3 + c] - b[((i - dy) * N + j - dx) * 3 + c]); q++; }
    m = Math.min(m, s / q);
  }
  // Peça pequena muda poucos pixels: a conta é sobre o tamanho do desenho, não sobre a casa toda.
  return comFundo ? m : (m / Math.max(2.5, (tinta(a) + tinta(b)) / 2)) * 10;
}
/** Junta as casas iguais. Devolve o número do grupo de cada uma. */
export function agrupar(cs: Float32Array[], limite = 2.6, comFundo = false): number[] {
  const reps: Float32Array[] = [];
  return cs.map((c) => { let k = -1, m = limite; reps.forEach((r, i) => { const d = diferenca(c, r, comFundo); if (d < m) { m = d; k = i; } }); if (k < 0) { reps.push(c); return reps.length - 1; } return k; });
}
/** Memória de casas: aprende uma vez, reconhece depois. */
export class Leitor {
  private mem: { s: Float32Array; v: string }[] = [];
  constructor(readonly limite = 2.6, readonly comFundo = false) {}
  guardar(s: Float32Array, v: string): void { this.mem.push({ s, v }); }
  get sabe(): number { return this.mem.length; }
  /** `folgado`: no meio da partida, com marcas por cima da casa, aceita o mais parecido. */
  ler(cs: Float32Array[], folgado = false): (string | null)[] {
    return cs.map((c) => { let v: string | null = null, m = folgado ? this.limite * 3 : this.limite; for (const x of this.mem) { const d = diferenca(c, x.s, this.comFundo); if (d < m) { m = d; v = x.v; } } return v; });
  }
  /** `valores` vem da IA e pode ter erro: em cada grupo de casas iguais vale a maioria. */
  aprender(cs: Float32Array[], valores: readonly string[]): string[] {
    const g = agrupar(cs, this.limite, this.comFundo), votos = new Map<number, Map<string, number>>();
    g.forEach((k, i) => { const m = votos.get(k) ?? new Map<string, number>(); m.set(valores[i], (m.get(valores[i]) ?? 0) + 1); votos.set(k, m); });
    const certo = new Map([...votos].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
    const ja = this.ler(cs);
    g.forEach((k, i) => { if (ja[i] === null && g.indexOf(k) === i) this.mem.push({ s: cs[i], v: certo.get(k)! }); });
    return g.map((k, i) => ja[i] ?? certo.get(k)!);
  }
  esquecer(): void { this.mem = []; }
}

/** No começo da partida de xadrez as peças têm lugar certo: aprende sem a IA. Devolve se as brancas estão embaixo. */
export function aprenderInicio(im: Imagem, g: Grade, leitor: Leitor): boolean | null {
  const cs = Array.from({ length: 64 }, (_, i) => assinatura(im, g, i)), cheia = cs.map((c) => tinta(c) > 2.5), d = (a: number, b: number) => diferenca(cs[a], cs[b]);
  if (cheia.some((c, i) => c !== (i < 16 || i > 47))) return null;
  // As peças repetidas têm de se parecer bem mais entre si do que com as vizinhas.
  const iguais = Math.max(...[0, 56].flatMap((l) => [d(l, l + 7), d(l + 1, l + 6), d(l + 2, l + 5)]), ...[8, 48].flatMap((l) => [1, 2, 3, 4, 5, 6, 7].map((c) => d(l, l + c))));
  const vizinhas = Math.min(...[0, 56].flatMap((l) => [d(l, l + 1), d(l + 1, l + 2), d(l, l + 2), d(l + 3, l + 4)])); if (iguais > 6 || iguais > vizinhas * 0.8) return null;
  // A peça clara é a branca.
  const luz = (l: number) => cs.slice(l, l + 8).reduce((t, c) => t + c.reduce((x, y) => x + y - 128, 0), 0), brancas = luz(48) > luz(8);
  const fundo = brancas ? "rnbqkbnr" : "RNBKQBNR", perto = brancas ? "RNBQKBNR" : "rnbkqbnr", v = [...fundo, ...(brancas ? "p" : "P").repeat(8), ...".".repeat(32), ...(brancas ? "P" : "p").repeat(8), ...perto];
  // Guarda cada peça na casa clara e na escura: na hora de ler vale a mais parecida.
  cs.forEach((c, i) => { if (i < 18 || i > 47) leitor.guardar(c, v[i]); });
  return brancas;
}
