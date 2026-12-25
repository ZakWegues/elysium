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

/** Quantas casas têm mesmo a cor da sua vez, e não só a mais parecida das duas. */
function fieis(im: Imagem, g: Grade): number {
  const cs = Array.from({ length: 64 }, (_, i) => corDoFundo(im, g, i)), meio = (r: number) => [0, 1, 2].map((k) => cs.filter((_, i) => ((i >> 3) + i) % 2 === r).map((c) => c[k]).sort((a, b) => a - b)[16]), m = [meio(0), meio(1)], d = longe(m[0], m[1]);
  return cs.filter((c, i) => longe(c, m[((i >> 3) + i) % 2]) < d * 0.35).length;
}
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
      // As quatro casas do meio, aceitando uma realçada (último lance), e depois as dezesseis.
      const a = cor(3, 3), b = cor(3, 4), a2 = cor(4, 4), b2 = cor(4, 3), D = Math.max(longe(a, b), longe(a2, b2)), T = Math.max(8, D * 0.35); if (D < 12 || (longe(a, a2) > T && longe(b, b2) > T)) continue;
      const dezesseis = Array.from({ length: 16 }, (_, i) => cor(2 + (i >> 2), 2 + (i & 3))), lado2 = (r: number) => dezesseis.filter((_, i) => ((i >> 2) + i) % 2 === r), meio = (l: number[][]) => [0, 1, 2].map((k) => l.map((q) => q[k]).sort((p, q) => p - q)[4]), A = lado2(0), B = lado2(1), mA = meio(A), mB = meio(B), d = longe(mA, mB);
      if (d < 12 || A.filter((q) => longe(q, mA) < d * 0.4).length < 6 || B.filter((q) => longe(q, mB) < d * 0.4).length < 6) continue;
      const g = { x, y, w: lado, h: lado, col: 8, lin: 8 }, n = bom2(pq, g, bom);
      if (n > m + 0.02) { m = n; melhor = g; }
    }
    if (m > 0.93) break; // com o último lance e a casa escolhida realçados ainda sobram 60
  }
  if (!melhor || m < 0.86) return null;
  const g = ajustarGrade(im, { ...melhor, x: melhor.x * f, y: melhor.y * f, w: melhor.w * f, h: melhor.h * f }, 0.09);
  if (Math.abs(g.w - g.h) >= g.w * 0.03) return null;
  // A barra em cima ou embaixo pode passar por fileira: ganha o lugar em que mais casas têm a cor certa.
  let certo: Grade = g, n = 0; const c = g.w / 8;
  for (const [i, j] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [0, -2], [0, 2], [-2, 0], [2, 0]]) {
    const q = { ...g, x: g.x + i * c, y: g.y + j * c }; if (q.x < -c * 0.1 || q.y < -c * 0.1 || q.x + q.w > im.w + c * 0.1 || q.y + q.h > im.h + c * 0.1) continue;
    const v = fieis(im, q); if (v > n) { n = v; certo = q; }
  }
  return certo === g ? g : ajustarGrade(im, certo, 0.03);
  function bom2(_i: Imagem, q: Grade, fn: (x: Grade) => number): number { const guarda = im; im = _i; try { return fn(q); } finally { im = guarda; } }
}

/** Como é a casa vazia clara e a escura neste tema: cor, textura e moldura. */
export interface Fundo { casas: [Float32Array, Float32Array]; folga: number }
const M = 40;
/** A casa em M x M pontos, cada um a média de quatro: tira o grão da textura. */
function amostra(im: Imagem, g: Grade, casa: number): Float32Array {
  const cw = g.w / g.col, ch = g.h / g.lin, x0 = g.x + (casa % g.col) * cw, y0 = g.y + Math.floor(casa / g.col) * ch, s = new Float32Array(M * M * 3);
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    const y = Math.max(0, Math.min(im.h - 2, Math.floor(y0 + (ch * (i + 0.5)) / M))), x = Math.max(0, Math.min(im.w - 2, Math.floor(x0 + (cw * (j + 0.5)) / M))), k = (y * im.w + x) * 4, l = k + im.w * 4;
    for (let c = 0; c < 3; c++) s[(i * M + j) * 3 + c] = (im.px[k + c] + im.px[k + 4 + c] + im.px[l + c] + im.px[l + 4 + c]) / 4;
  }
  return s;
}
const meioDe = (l: number[]): number => l.sort((a, b) => a - b)[l.length >> 1];
/** Quanto a casa inteira está mais clara ou escura que o normal (último lance, casa escolhida): medido na beirada. */
function desvio(s: Float32Array, f: Float32Array): Cor3 {
  const r: number[][] = [[], [], []];
  for (let i = 2; i < M - 2; i++) for (const k of [i * M + 3, i * M + M - 4, 3 * M + i]) for (let c = 0; c < 3; c++) r[c].push(s[k * 3 + c] - f[k * 3 + c]);
  return r.map(meioDe) as Cor3;
}
/**
 * Aprende o fundo pelas casas que mais se repetem em cada cor: vazias há sempre muitas, e iguais entre si.
 * `discos` (damas): as peças também se repetem, e mais que as vazias; vazia é a que tem o meio da cor da beirada.
 */
export function aprenderFundo(im: Imagem, g: Grade, discos = false): Fundo {
  const n = discos ? 6 : 9, miolo = (s: Float32Array): number => { const t = [0, 0, 0]; for (let i = 0; i < 12; i++) for (let c = 0; c < 3; c++) { t[c] -= (s[(3 * M + 3 + i * 3) * 3 + c] + s[((M - 4) * M + 3 + i * 3) * 3 + c]) / 24; for (let j = 0; j < 12; j++) t[c] += s[((i + 14) * M + j + 14) * 3 + c] / 144; } return t.reduce((a, b) => a + Math.abs(b), 0); };
  const cs = Array.from({ length: g.col * g.lin }, (_, i) => amostra(im, g, i)), sobra: number[] = [];
  const longe = (a: Float32Array, b: Float32Array): number => { const d = desvio(a, b); let t = 0; for (let i = 3; i < M - 3; i += 2) for (let j = 3 + (i % 4 >> 1); j < M - 3; j += 3) for (let c = 0; c < 3; c++) t += Math.abs(a[(i * M + j) * 3 + c] - b[(i * M + j) * 3 + c] - d[c]); return t; };
  const casas = [0, 1].map((r) => {
    const l = cs.filter((_, i) => (Math.floor(i / g.col) + i) % 2 === r), perto = l.map((a) => l.map((b) => ({ s: b, d: a === b ? 0 : longe(a, b) })).sort((x, y) => x.d - y.d).slice(0, n)).sort((x, y) => x[n - 1].d - y[n - 1].d), lisas = (discos ? perto.map((x) => ({ x, t: x.reduce((a, q) => a + miolo(q.s), 0) })).sort((a, b) => a.t - b.t)[0].x : perto[0]).map((x) => x.s), f = new Float32Array(M * M * 3);
    for (let k = 0; k < f.length; k++) f[k] = meioDe(lisas.map((s) => s[k]));
    for (const s of lisas) { const d = desvio(s, f); for (let k = 0; k < f.length; k += 3 * 7) sobra.push(Math.abs(s[k] - f[k] - d[0]) + Math.abs(s[k + 1] - f[k + 1] - d[1]) + Math.abs(s[k + 2] - f[k + 2] - d[2])); }
    return f;
  }) as [Float32Array, Float32Array];
  return { casas, folga: Math.max(26, Math.min(80, sobra.sort((a, b) => a - b)[Math.floor(sobra.length * 0.98)] * 1.6)) };
}

const N = 18;
/** A cor da casa atrás do desenho: peça clara em casa clara perde o miolo, e a comparação precisa saber disso. */
const atras = new WeakMap<Float32Array, { cor: Cor3; folga: number }>();
/** O desenho da casa em 18x18. O que tem a cor do fundo vira cinza, para a peça ser igual em casa clara ou escura (`comFundo`: a cor do fundo conta). */
export function assinatura(im: Imagem, g: Grade, casa: number, comFundo = false, fundo?: Fundo): Float32Array {
  const cw = g.w / g.col, ch = g.h / g.lin, x0 = g.x + (casa % g.col) * cw, y0 = g.y + Math.floor(casa / g.col) * ch, s = new Float32Array(N * N * 3), f = comFundo || fundo ? null : corDoFundo(im, g, casa);
  const base = fundo?.casas[(Math.floor(casa / g.col) + casa) % 2], d = base ? desvio(amostra(im, g, casa), base) : null;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const xa = x0 + cw * (0.12 + (0.76 * j) / N), ya = y0 + ch * (0.12 + (0.76 * i) / N), pw = (cw * 0.76) / N, ph = (ch * 0.76) / N; let q = 0; const t = [0, 0, 0];
    for (let y = Math.floor(ya); y <= ya + ph; y += Math.max(1, Math.floor(ph / 2))) for (let x = Math.floor(xa); x <= xa + pw; x += Math.max(1, Math.floor(pw / 2))) {
      if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue; const k = (y * im.w + x) * 4, b = base ? (Math.max(0, Math.min(M - 1, Math.floor(((y - y0) / ch) * M))) * M + Math.max(0, Math.min(M - 1, Math.floor(((x - x0) / cw) * M)))) * 3 : 0;
      const vazio = base && d ? Math.abs(im.px[k] - base[b] - d[0]) + Math.abs(im.px[k + 1] - base[b + 1] - d[1]) + Math.abs(im.px[k + 2] - base[b + 2] - d[2]) < fundo!.folga
        : f && Math.abs(im.px[k] - f[0]) + Math.abs(im.px[k + 1] - f[1]) + Math.abs(im.px[k + 2] - f[2]) < 36;
      for (let c = 0; c < 3; c++) t[c] += vazio ? 128 : im.px[k + c]; q++;
    }
    for (let c = 0; c < 3; c++) s[(i * N + j) * 3 + c] = t[c] / (q || 1);
  }
  if (base && d) atras.set(s, { cor: [0, 1, 2].map((c) => base[((M >> 1) * M + (M >> 1)) * 3 + c] + d[c]) as Cor3, folga: fundo!.folga });
  return s;
}
/** A peça pela silhueta: a cor média com o miolo, mesmo quando ele tem a cor da casa, a altura em pontos (de 0 a 32) e onde cada linha dela começa e acaba. */
export function silhueta(im: Imagem, g: Grade, casa: number, fundo: Fundo): { cor: Cor3; altura: number; borda: Int16Array } {
  const s = amostra(im, g, casa), f = fundo.casas[(Math.floor(casa / g.col) + casa) % 2], d = desvio(s, f), t: Cor3 = [0, 0, 0], borda = new Int16Array((M - 8) * 2).fill(-1); let q = 0, altura = 0;
  for (let i = 4; i < M - 4; i++) {
    const um = (j: number, l = i) => { const k = (l * M + j) * 3; return Math.abs(s[k] - f[k] - d[0]) + Math.abs(s[k + 1] - f[k + 1] - d[1]) + Math.abs(s[k + 2] - f[k + 2] - d[2]) >= fundo.folga; }, e = (j: number) => um(j) && (um(j - 1) || um(j + 1) || um(j, i - 1) || um(j, i + 1)); // ponto solto é ruído; contorno fino tem vizinho em cima ou embaixo
    let a = 5, b = M - 6; while (a < b && !e(a)) a++; while (b > a && !e(b)) b--;
    if (b - a <= 2) continue;
    altura++; borda[(i - 4) * 2] = a; borda[(i - 4) * 2 + 1] = b; for (let j = a; j <= b; j++) { for (let c = 0; c < 3; c++) t[c] += s[(i * M + j) * 3 + c]; q++; }
  }
  return { cor: t.map((x) => x / (q || 1)) as Cor3, altura, borda };
}
/** Quanto dois contornos diferem, em pontos por linha, aceitando a peça um pouco fora do lugar. */
export function contornos(a: Int16Array, b: Int16Array): number {
  const n = a.length / 2; let m = Infinity;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -2; dx <= 2; dx++) {
    let s = 0, q = 0;
    for (let i = 0; i < n; i++) {
      const j = i + dy, x = a[i * 2] >= 0, y = j >= 0 && j < n && b[j * 2] >= 0; if (!x && !y) continue; q++;
      s += x && y ? Math.min(12, Math.abs(a[i * 2] - b[j * 2] - dx) + Math.abs(a[i * 2 + 1] - b[j * 2 + 1] - dx)) : 12;
    }
    if (q) m = Math.min(m, s / q + Math.abs(dy) * 0.05);
  }
  return m;
}
/** Quanto da casa é desenho, e não fundo. */
export const tinta = (v: Float32Array): number => { let s = 0; for (let i = 0; i < v.length; i++) s += Math.abs(v[i] - 128); return s / v.length; };
/** Diferença entre duas casas, aceitando um pixel de desvio. */
export function diferenca(a: Float32Array, b: Float32Array, comFundo = false): number {
  let m = Infinity; const fa = atras.get(a), fb = atras.get(b), some = (v: Float32Array, k: number, f?: { cor: Cor3; folga: number }) => !!f && Math.abs(v[k] - f.cor[0]) + Math.abs(v[k + 1] - f.cor[1]) + Math.abs(v[k + 2] - f.cor[2]) < f.folga, oco = (v: Float32Array, k: number) => v[k] === 128 && v[k + 1] === 128 && v[k + 2] === 128;
  for (const [dy, dx] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
    let s = 0, q = 0;
    for (let i = Math.max(0, dy); i < N + Math.min(0, dy); i++) for (let j = Math.max(0, dx); j < N + Math.min(0, dx); j++) {
      const k = (i * N + j) * 3, l = ((i - dy) * N + j - dx) * 3; q += 3;
      if ((fa && oco(a, k) && some(b, l, fa)) || (fb && oco(b, l) && some(a, k, fb))) continue; // na outra casa esse pedaço também sumiria
      for (let c = 0; c < 3; c++) s += Math.abs(a[k + c] - b[l + c]);
    }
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
