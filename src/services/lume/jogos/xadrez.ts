/**
 * Xadrez do Lume (24/12): regras completas e um motor próprio, que joga quando não há o Stockfish.
 * Tabuleiro de 0 a 63, a8 = 0 e h1 = 63. Peças brancas positivas, pretas negativas.
 */
export const P = 1, C = 2, B = 3, T = 4, D = 5, R = 6;
const LETRAS = " PNBRQK";
export interface Posicao { casas: Int8Array; brancas: boolean; roques: number; passante: number; lances50: number }
/** `promo`: a peça da promoção (sem sinal), ou 0. */
export interface Lance { de: number; para: number; promo: number }

export const INICIO = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const nomeDaCasa = (c: number): string => "abcdefgh"[c & 7] + (8 - (c >> 3));
export const casaDe = (n: string): number => (8 - Number(n[1])) * 8 + "abcdefgh".indexOf(n[0]);
export const textoDoLance = (l: Lance): string => nomeDaCasa(l.de) + nomeDaCasa(l.para) + (l.promo ? LETRAS[l.promo].toLowerCase() : "");

export function deFen(fen: string): Posicao {
  const [t, vez = "w", roq = "-", pas = "-", c50 = "0"] = fen.trim().split(/\s+/), casas = new Int8Array(64);
  let i = 0;
  for (const ch of t) {
    if (ch === "/") continue;
    if (/\d/.test(ch)) { i += Number(ch); continue; }
    const p = LETRAS.indexOf(ch.toUpperCase());
    if (p < 1 || i > 63) throw new Error("posição inválida");
    casas[i++] = ch === ch.toUpperCase() ? p : -p;
  }
  if (i !== 64) throw new Error("posição inválida");
  return { casas, brancas: vez !== "b", roques: (roq.includes("K") ? 1 : 0) | (roq.includes("Q") ? 2 : 0) | (roq.includes("k") ? 4 : 0) | (roq.includes("q") ? 8 : 0), passante: pas === "-" ? -1 : casaDe(pas), lances50: Number(c50) || 0 };
}
export function paraFen(p: Posicao): string {
  const t = Array.from({ length: 8 }, (_, l) => Array.from(p.casas.slice(l * 8, l * 8 + 8), (v) => (v === 0 ? "." : v > 0 ? LETRAS[v] : LETRAS[-v].toLowerCase())).join("").replace(/\.+/g, (x) => String(x.length))).join("/");
  return `${t} ${p.brancas ? "w" : "b"} ${"KQkq".split("").filter((_, i) => p.roques & (1 << i)).join("") || "-"} ${p.passante < 0 ? "-" : nomeDaCasa(p.passante)} ${p.lances50} 1`;
}
export const copiar = (p: Posicao): Posicao => ({ ...p, casas: p.casas.slice() });

const RETAS = [[0, 1], [0, -1], [1, 0], [-1, 0]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], SALTOS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const alvos = (dirs: number[][], longe: boolean): number[][][] => Array.from({ length: 64 }, (_, c) => dirs.map(([dl, dc]) => {
  const sai: number[] = []; let l = (c >> 3) + dl, k = (c & 7) + dc;
  while (l >= 0 && l < 8 && k >= 0 && k < 8) { sai.push(l * 8 + k); if (!longe) break; l += dl; k += dc; }
  return sai;
}).filter((s) => s.length));
const CAV = alvos(SALTOS, false), REI = alvos([...RETAS, ...DIAG], false), RETO = alvos(RETAS, true), CRUZ = alvos(DIAG, true);

export function atacada(b: Int8Array, casa: number, porBrancas: boolean): boolean {
  const s = porBrancas ? 1 : -1, col = casa & 7, atras = casa + (porBrancas ? 8 : -8);
  if (atras >= 0 && atras < 64) { if (col > 0 && b[atras - 1] === P * s) return true; if (col < 7 && b[atras + 1] === P * s) return true; }
  for (const r of CAV[casa]) if (b[r[0]] === C * s) return true;
  for (const r of REI[casa]) if (b[r[0]] === R * s) return true;
  for (const r of RETO[casa]) for (const c of r) { const p = b[c]; if (!p) continue; if (p === T * s || p === D * s) return true; break; }
  for (const r of CRUZ[casa]) for (const c of r) { const p = b[c]; if (!p) continue; if (p === B * s || p === D * s) return true; break; }
  return false;
}
export const emXeque = (p: Posicao): boolean => atacada(p.casas, p.casas.indexOf(p.brancas ? R : -R), !p.brancas);

function quase(p: Posicao, soCapturas: boolean): Lance[] {
  const b = p.casas, s = p.brancas ? 1 : -1, sai: Lance[] = [];
  const por = (de: number, para: number) => { const v = b[para] * s; if (v < 0 || (v === 0 && !soCapturas)) sai.push({ de, para, promo: 0 }); return b[para] !== 0; };
  for (let c = 0; c < 64; c++) {
    const q = b[c] * s; if (q <= 0) continue;
    if (q === P) {
      const f = -8 * s, l = c >> 3, fim = (p.brancas ? 1 : 6) === l, um = c + f;
      const anda = (para: number) => { if (fim) for (const promo of soCapturas ? [D] : [D, C, T, B]) sai.push({ de: c, para, promo }); else sai.push({ de: c, para, promo: 0 }); };
      if (!b[um] && (!soCapturas || fim)) { anda(um); if (!soCapturas && l === (p.brancas ? 6 : 1) && !b[um + f]) sai.push({ de: c, para: um + f, promo: 0 }); }
      if ((c & 7) > 0 && (b[um - 1] * s < 0 || um - 1 === p.passante)) anda(um - 1);
      if ((c & 7) < 7 && (b[um + 1] * s < 0 || um + 1 === p.passante)) anda(um + 1);
    } else if (q === C) for (const r of CAV[c]) por(c, r[0]);
    else if (q === R) {
      for (const r of REI[c]) por(c, r[0]);
      if (soCapturas) continue;
      const casa = p.brancas ? 60 : 4, m = p.brancas ? 1 : 4;
      if (c !== casa || !(p.roques & (m * 3)) || atacada(b, casa, !p.brancas)) continue;
      if ((p.roques & m) && b[casa + 3] === T * s && !b[casa + 1] && !b[casa + 2] && !atacada(b, casa + 1, !p.brancas)) sai.push({ de: c, para: casa + 2, promo: 0 });
      if ((p.roques & (m * 2)) && b[casa - 4] === T * s && !b[casa - 1] && !b[casa - 2] && !b[casa - 3] && !atacada(b, casa - 1, !p.brancas)) sai.push({ de: c, para: casa - 2, promo: 0 });
    } else {
      if (q !== B) for (const r of RETO[c]) for (const x of r) if (por(c, x)) break;
      if (q !== T) for (const r of CRUZ[c]) for (const x of r) if (por(c, x)) break;
    }
  }
  return sai;
}

const GUARDA = new Int8Array(64).fill(15); GUARDA[60] = 12; GUARDA[63] = 14; GUARDA[56] = 13; GUARDA[4] = 3; GUARDA[7] = 11; GUARDA[0] = 7;
/** Faz o lance numa cópia. */
export function fazer(p: Posicao, l: Lance): Posicao {
  const n = copiar(p), b = n.casas, q = b[l.de], s = p.brancas ? 1 : -1, comeu = b[l.para] !== 0;
  b[l.para] = l.promo ? l.promo * s : q; b[l.de] = 0;
  if (q === P * s && l.para === p.passante) b[l.para + 8 * s] = 0;
  if (q === R * s && Math.abs(l.para - l.de) === 2) { const dir = l.para > l.de; b[dir ? l.para + 1 : l.para - 2] = 0; b[dir ? l.para - 1 : l.para + 1] = T * s; }
  n.passante = q === P * s && Math.abs(l.para - l.de) === 16 ? (l.de + l.para) / 2 : -1;
  n.roques &= GUARDA[l.de] & GUARDA[l.para];
  n.lances50 = comeu || q === P * s ? 0 : p.lances50 + 1;
  n.brancas = !p.brancas;
  return n;
}
const legal = (p: Posicao, l: Lance): Posicao | null => { const n = fazer(p, l); return atacada(n.casas, n.casas.indexOf(p.brancas ? R : -R), n.brancas) ? null : n; };
export const lances = (p: Posicao): Lance[] => quase(p, false).filter((l) => legal(p, l));

// ---------- motor ----------
const VALOR = [0, 100, 320, 330, 500, 900, 0];
// Do lado das brancas, a8 primeiro. Valores do "Simplified Evaluation" (domínio público, Tomasz Michniewski).
const MAPA: Record<number, number[]> = {
  [P]: [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
  [C]: [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
  [B]: [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
  [T]: [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
  [D]: [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
  [R]: [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20],
};
const REI_FIM = [-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50];

/** Em centésimos de peão, para quem joga. */
export function avaliar(p: Posicao): number {
  let nota = 0, peso = 0, bisposB = 0, bisposP = 0; const b = p.casas, peoes = [new Int8Array(8).fill(-1), new Int8Array(8).fill(8)], reis = [0, 0];
  for (let c = 0; c < 64; c++) {
    const q = b[c]; if (!q) continue;
    const t = Math.abs(q), casa = q > 0 ? c : c ^ 56;
    if (t === R) { reis[q > 0 ? 0 : 1] = c; continue; }
    if (t !== P) peso += VALOR[t];
    if (t === B) { if (q > 0) bisposB++; else bisposP++; }
    if (t === P) { const l = c >> 3, k = c & 7; if (q > 0) peoes[0][k] = Math.max(peoes[0][k], l); else peoes[1][k] = Math.min(peoes[1][k], l); }
    nota += (q > 0 ? 1 : -1) * (VALOR[t] + MAPA[t][casa]);
  }
  if (bisposB > 1) nota += 30; if (bisposP > 1) nota -= 30;
  // Peão passado vale mais quanto mais perto de virar dama.
  for (let c = 8; c < 56; c++) {
    const q = b[c]; if (q !== P && q !== -P) continue;
    const l = c >> 3, k = c & 7; let livre = true;
    for (let x = Math.max(0, k - 1); x <= Math.min(7, k + 1); x++) if (q > 0 ? peoes[1][x] < l : peoes[0][x] > l) livre = false;
    if (livre) { const passo = q > 0 ? 7 - l : l; nota += (q > 0 ? 1 : -1) * passo * passo * 3; }
  }
  const fim = Math.max(0, 1 - peso / 5200);
  const rei = (c: number, br: boolean) => { const k = br ? c : c ^ 56; return MAPA[R][k] * (1 - fim) + REI_FIM[k] * fim; };
  nota += rei(reis[0], true) - rei(reis[1], false);
  // Final ganho: empurra o rei perdido para o canto e aproxima o outro.
  if (fim > 0.6 && Math.abs(nota) > 300) {
    const g = nota > 0, perde = reis[g ? 1 : 0], ganha = reis[g ? 0 : 1], pl = perde >> 3, pk = perde & 7;
    nota += (g ? 1 : -1) * (10 * (Math.max(3 - pl, pl - 4) + Math.max(3 - pk, pk - 4)) + 4 * (14 - Math.abs(pl - (ganha >> 3)) - Math.abs(pk - (ganha & 7))));
  }
  return Math.round(p.brancas ? nota : -nota);
}

export const MATE = 100_000;
const chave = (p: Posicao): string => String.fromCharCode(...p.casas.map((v) => v + 7), p.passante + 2, p.roques + 1, p.brancas ? 1 : 2);
/** `seguida`: como o motor acha que a partida continua, a começar por este lance. */
export interface Escolha { lance: Lance; nota: number; fundo: number; seguida?: Lance[] }

/**
 * O melhor lance em até `ms`. Cede a vez entre um lance da raiz e outro, para o app não travar.
 * `vistas`: posições que já apareceram na partida, para não repetir quando está ganhando.
 */
export async function melhorLance(p: Posicao, ms = 900, vistas: readonly string[] = [], fundoMax = 30): Promise<Escolha | null> {
  const fim = Date.now() + ms, tabela = new Map<string, { f: number; n: number; tipo: number; l: Lance | null }>(), mata: (Lance | undefined)[] = [], hist = new Int32Array(4096 * 2);
  const repetidas = new Set(vistas); let nos = 0, acabou = false;
  const ordenar = (b: Int8Array, ls: Lance[], topo: Lance | null | undefined, prof: number, vez: number): Lance[] => {
    const v = ls.map((l) => {
      if (topo && l.de === topo.de && l.para === topo.para && l.promo === topo.promo) return 1e9;
      const alvo = Math.abs(b[l.para]); if (alvo || l.promo) return 1e8 + VALOR[alvo] * 10 + VALOR[l.promo] - Math.abs(b[l.de]);
      const k = mata[prof]; return k && k.de === l.de && k.para === l.para ? 1e7 : hist[vez * 4096 + l.de * 64 + l.para];
    });
    return ls.map((_, i) => i).sort((x, y) => v[y] - v[x]).map((i) => ls[i]);
  };
  const quieto = (q: Posicao, a: number, z: number): number => {
    if ((++nos & 1023) === 0 && Date.now() > fim) acabou = true;
    const base = avaliar(q); if (acabou || base >= z) return base; if (base > a) a = base;
    for (const l of ordenar(q.casas, quase(q, true), null, 99, 0)) {
      if (base + VALOR[Math.abs(q.casas[l.para])] + VALOR[l.promo] + 200 < a && !l.promo) continue;
      const n = legal(q, l); if (!n) continue;
      const v = -quieto(n, -z, -a); if (acabou) return a; if (v >= z) return v; if (v > a) a = v;
    }
    return a;
  };
  const busca = (q: Posicao, f: number, a: number, z: number, prof: number, nulo: boolean): number => {
    if (q.lances50 >= 100) return 0;
    const xeque = emXeque(q); if (xeque) f++;
    if (f <= 0) return quieto(q, a, z);
    if ((++nos & 1023) === 0 && Date.now() > fim) acabou = true;
    if (acabou) return 0;
    const k = chave(q); if (prof < 3 && repetidas.has(k)) return 0;
    const t = tabela.get(k);
    if (t && t.f >= f && Math.abs(t.n) < MATE - 200 && (t.tipo === 0 || (t.tipo === 1 && t.n >= z) || (t.tipo === 2 && t.n <= a))) return t.n;
    if (nulo && !xeque && f >= 3 && z < MATE - 200 && q.casas.some((v) => { const w = v * (q.brancas ? 1 : -1); return w > P && w < R; })) {
      const v = -busca({ ...q, brancas: !q.brancas, passante: -1 }, f - 3, -z, -z + 1, prof + 1, false);
      if (!acabou && v >= z) return z;
    }
    let melhor = -MATE * 2, qual: Lance | null = null, i = 0; const a0 = a, vez = q.brancas ? 1 : 0;
    for (const l of ordenar(q.casas, quase(q, false), t?.l, prof, vez)) {
      const n = legal(q, l); if (!n) continue; i++;
      const calmo = !q.casas[l.para] && !l.promo;
      let v: number;
      if (i === 1) v = -busca(n, f - 1, -z, -a, prof + 1, true);
      else {
        v = -busca(n, f - 1 - (calmo && !xeque && i > 4 && f >= 3 ? 1 : 0), -a - 1, -a, prof + 1, true);
        if (v > a && !acabou) v = -busca(n, f - 1, -z, -a, prof + 1, true);
      }
      if (acabou) return 0;
      if (v > melhor) { melhor = v; qual = l; }
      if (v > a) a = v;
      if (a >= z) { if (calmo) { mata[prof] = l; hist[vez * 4096 + l.de * 64 + l.para] += f * f; } break; }
    }
    if (!i) return xeque ? -MATE + prof : 0;
    if (tabela.size > 400_000) tabela.clear();
    tabela.set(k, { f, n: melhor, tipo: melhor >= z ? 1 : melhor <= a0 ? 2 : 0, l: qual });
    return melhor;
  };
  // Na tela a promoção é sempre dama: é a que todo site oferece primeiro.
  let raiz = lances(p).filter((l) => !l.promo || l.promo === D); if (!raiz.length) return null;
  raiz = ordenar(p.casas, raiz, null, 0, 0);
  let escolha: Escolha = { lance: raiz[0], nota: avaliar(p), fundo: 0 };
  if (raiz.length === 1) return escolha;
  for (let f = 1; f <= fundoMax && !acabou; f++) {
    let a = -MATE * 2, melhor: Lance | null = null;
    for (const l of raiz) {
      const n = fazer(p, l);
      let v = melhor ? -busca(n, f - 1, -a - 1, -a, 1, true) : -busca(n, f - 1, -MATE * 2, -a, 1, true);
      if (!acabou && melhor && v > a) v = -busca(n, f - 1, -MATE * 2, -a, 1, true);
      if (acabou) break;
      if (v > a) { a = v; melhor = l; }
      await new Promise((r) => setImmediate(r));
      if (Date.now() > fim) { acabou = true; break; }
    }
    // Fundo incompleto: o primeiro lance é o melhor do fundo anterior, então trocar só melhora.
    if (melhor) { escolha = { lance: melhor, nota: a, fundo: f }; raiz = [melhor, ...raiz.filter((l) => l !== melhor)]; }
    if (Math.abs(escolha.nota) > MATE - 200) break;
  }
  return escolha;
}
export const chaveDaPosicao = chave;

const NOME = ["", "peão", "cavalo", "bispo", "torre", "dama", "rei"];
/** Por que este lance, em palavras simples. */
export function porque(p: Posicao, e: Escolha): string {
  const b = p.casas, q = Math.abs(b[e.lance.de]), alvo = Math.abs(b[e.lance.para]), n = fazer(p, e.lance), resta = lances(n).length, dito: string[] = [];
  if (!resta && emXeque(n)) return "É xeque-mate.";
  if (q === R && Math.abs(e.lance.para - e.lance.de) === 2) dito.push("faz o roque e protege o rei");
  if (e.lance.promo) dito.push("o peão vira dama");
  if (alvo) dito.push(`captura ${alvo === D || alvo === T ? "a" : "o"} ${NOME[alvo]}`);
  if (emXeque(n)) dito.push("dá xeque");
  if (e.nota > MATE - 200) dito.push("leva ao mate");
  if (!dito.length && atacada(b, e.lance.de, !p.brancas) && q !== P) dito.push(`tira ${q === D || q === T ? "a" : "o"} ${NOME[q]} do ataque`);
  if (!dito.length && (q === C || q === B) && (e.lance.de >> 3) === (p.brancas ? 7 : 0)) dito.push(`traz o ${NOME[q]} para o jogo`);
  if (!dito.length && [27, 28, 35, 36].includes(e.lance.para)) dito.push("ocupa o centro");
  if (!dito.length) dito.push(`melhora a posição d${q === D || q === T ? "a" : "o"} ${NOME[q]}`);
  const t = dito.join(", ");
  return t[0].toUpperCase() + t.slice(1) + ".";
}
