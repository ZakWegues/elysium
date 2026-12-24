/** Os outros jogos do Lume (24/12): cada um com a regra e a conta dele. Tudo puro, sem tela. */

// ---------- jogo da velha ----------
const LINHAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const quemGanhouVelha = (t: readonly string[]): string => LINHAS.find(([a, b, c]) => t[a] && t[a] === t[b] && t[a] === t[c])?.map((i) => t[i])[0] ?? "";
/** A casa para jogar, ou -1. Nunca perde. */
export function velha(t: readonly string[], eu: "X" | "O"): number {
  const outro = eu === "X" ? "O" : "X";
  const nota = (b: string[], vez: string, f: number): number => {
    const g = quemGanhouVelha(b); if (g) return g === eu ? 10 - f : f - 10;
    const vagas = b.flatMap((v, i) => (v ? [] : [i])); if (!vagas.length) return 0;
    const ns = vagas.map((i) => { b[i] = vez; const n = nota(b, vez === "X" ? "O" : "X", f + 1); b[i] = ""; return n; });
    return vez === eu ? Math.max(...ns) : Math.min(...ns);
  };
  if (quemGanhouVelha(t)) return -1;
  const b = [...t]; let melhor = -1, m = -99;
  for (const i of [4, 0, 2, 6, 8, 1, 3, 5, 7]) if (!b[i]) { b[i] = eu; const n = nota(b, outro, 1); b[i] = ""; if (n > m) { m = n; melhor = i; } }
  return melhor;
}

// ---------- damas (regra brasileira: 8x8, captura obrigatória da maioria, dama voadora) ----------
/** 64 casas. 1 = peça minha, 2 = dama minha, -1 e -2 = do outro. As minhas sobem (linha 7 → 0). */
export type Damas = number[];
export interface LanceDeDamas { caminho: number[]; comidas: number[] }
const DIR = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
export function lancesDeDamas(b: Damas, eu: 1 | -1): LanceDeDamas[] {
  const caps: LanceDeDamas[] = [], calmos: LanceDeDamas[] = [];
  const come = (c: number, dama: boolean, caminho: number[], comidas: number[], t: Damas): void => {
    let achou = false;
    for (const [dl, dc] of DIR) {
      let l = (c >> 3) + dl, k = (c & 7) + dc, preso = -1;
      while (l >= 0 && l < 8 && k >= 0 && k < 8) {
        const i = l * 8 + k, v = t[i] * eu;
        if (preso < 0) { if (v > 0 || comidas.includes(i)) break; if (v < 0) preso = i; else if (!dama) break; }
        else { if (t[i] !== 0) break; achou = true; come(i, dama, [...caminho, i], [...comidas, preso], t); if (!dama) break; }
        if (!dama && preso < 0) break;
        l += dl; k += dc;
      }
    }
    if (!achou && comidas.length) caps.push({ caminho, comidas });
  };
  for (let c = 0; c < 64; c++) {
    const v = b[c] * eu; if (v <= 0) continue;
    const t = [...b]; t[c] = 0; come(c, v === 2, [c], [], t);
    for (const [dl, dc] of DIR) {
      if (v === 1 && dl !== -eu) continue;
      let l = (c >> 3) + dl, k = (c & 7) + dc;
      while (l >= 0 && l < 8 && k >= 0 && k < 8 && !b[l * 8 + k]) { calmos.push({ caminho: [c, l * 8 + k], comidas: [] }); if (v === 1) break; l += dl; k += dc; }
    }
  }
  if (!caps.length) return calmos;
  const n = Math.max(...caps.map((x) => x.comidas.length));
  return caps.filter((x) => x.comidas.length === n);
}
export function fazerDamas(b: Damas, l: LanceDeDamas): Damas {
  const n = [...b], de = l.caminho[0], para = l.caminho[l.caminho.length - 1], p = n[de];
  n[de] = 0; for (const c of l.comidas) n[c] = 0;
  n[para] = (p === 1 && para < 8) || (p === -1 && para > 55) ? p * 2 : p;
  return n;
}
export function damas(b: Damas, ms = 700): LanceDeDamas | null {
  const fim = Date.now() + ms;
  const nota = (t: Damas) => t.reduce((s, v, i) => s + (v === 1 ? 100 + (7 - (i >> 3)) * 3 + (i > 55 ? 8 : 0) : v === 2 ? 320 : v === -1 ? -100 - (i >> 3) * 3 - (i < 8 ? 8 : 0) : v === -2 ? -320 : 0), 0);
  const busca = (t: Damas, eu: 1 | -1, f: number, a: number, z: number): number => {
    const ls = lancesDeDamas(t, eu); if (!ls.length) return -9000 - f;
    if ((f <= 0 && !ls[0].comidas.length) || f < -8 || Date.now() > fim) return nota(t) * eu;
    for (const l of ls) { const v = -busca(fazerDamas(t, l), -eu as 1 | -1, f - 1, -z, -a); if (v > a) a = v; if (a >= z) break; }
    return a;
  };
  let ls = lancesDeDamas(b, 1); if (!ls.length) return null;
  for (let f = 1; f < 16 && Date.now() < fim && ls.length > 1; f++) {
    const ns = new Map<LanceDeDamas, number>(); let a = -1e6;
    for (const l of ls) { const v = -busca(fazerDamas(b, l), -1, f, -1e6, -a + 1); ns.set(l, v); a = Math.max(a, v); }
    if (Date.now() < fim) ls = [...ls].sort((x, y) => ns.get(y)! - ns.get(x)!);
  }
  return ls[0];
}

// ---------- 2048 ----------
export type Direcao = "left" | "right" | "up" | "down";
function empurrar(l: number[]): number[] {
  const v = l.filter(Boolean), s: number[] = [];
  for (let i = 0; i < v.length; i++) if (v[i] === v[i + 1]) { s.push(v[i] * 2); i++; } else s.push(v[i]);
  while (s.length < 4) s.push(0);
  return s;
}
export function mover2048(t: readonly number[], d: Direcao): number[] {
  const n = new Array<number>(16);
  for (let i = 0; i < 4; i++) {
    const ix = [0, 1, 2, 3].map((j) => (d === "left" ? i * 4 + j : d === "right" ? i * 4 + 3 - j : d === "up" ? j * 4 + i : (3 - j) * 4 + i));
    empurrar(ix.map((k) => t[k])).forEach((v, j) => { n[ix[j]] = v; });
  }
  return n;
}
const DIRS: Direcao[] = ["left", "down", "right", "up"];
const COBRA = [65536, 32768, 16384, 8192, 512, 1024, 2048, 4096, 256, 128, 64, 32, 2, 4, 8, 16];
const nota2048 = (t: readonly number[]): number => {
  let s = 0, vagas = 0, quebra = 0;
  for (let i = 0; i < 16; i++) {
    if (!t[i]) { vagas++; continue; }
    s += t[i] * COBRA[i];
    if (i % 4 < 3 && t[i + 1]) quebra += Math.abs(Math.log2(t[i]) - Math.log2(t[i + 1]));
    if (i < 12 && t[i + 4]) quebra += Math.abs(Math.log2(t[i]) - Math.log2(t[i + 4]));
  }
  const m = Math.max(...t);
  return s / 65536 + vagas * m * 0.12 - quebra * m * 0.02;
};
export function jogar2048(t: readonly number[]): Direcao | null {
  const vagasDe = (b: readonly number[]) => b.flatMap((v, i) => (v ? [] : [i]));
  const minha = (b: readonly number[], f: number): number => {
    let m = -1e9; for (const d of DIRS) { const n = mover2048(b, d); if (n.some((v, i) => v !== b[i])) m = Math.max(m, sorte(n, f)); }
    return m === -1e9 ? -1e6 : m;
  };
  const sorte = (b: number[], f: number): number => {
    if (f <= 0) return nota2048(b);
    let vs = vagasDe(b); if (!vs.length) return nota2048(b);
    if (vs.length > 5) vs = vs.filter((_, i) => i % Math.ceil(vs.length / 5) === 0);
    let s = 0; for (const v of vs) { b[v] = 2; s += 0.9 * minha(b, f - 1); b[v] = 4; s += 0.1 * minha(b, f - 1); b[v] = 0; }
    return s / vs.length;
  };
  const f = vagasDe(t).length < 4 ? 3 : 2; let melhor: Direcao | null = null, m = -Infinity;
  for (const d of DIRS) { const n = mover2048(t, d); if (n.every((v, i) => v === t[i])) continue; const v = sorte(n, f); if (v > m) { m = v; melhor = d; } }
  return melhor;
}

// ---------- sudoku ----------
/** A solução, ou null se não tem nenhuma ou tem mais de uma (número lido errado). */
export function sudoku(t: readonly number[]): number[] | null {
  const b = [...t], usados = (i: number): number => { let m = 0; const l = Math.floor(i / 9), c = i % 9, q = Math.floor(l / 3) * 27 + Math.floor(c / 3) * 3;
    for (let k = 0; k < 9; k++) m |= (1 << b[l * 9 + k]) | (1 << b[k * 9 + c]) | (1 << b[q + Math.floor(k / 3) * 9 + (k % 3)]); return m; };
  for (let i = 0; i < 81; i++) { const v = b[i]; if (!v) continue; b[i] = 0; const ruim = usados(i) & (1 << v); b[i] = v; if (ruim) return null; }
  let achada: number[] | null = null, quantas = 0, nos = 0;
  const vai = (): void => {
    if (quantas > 1 || ++nos > 200_000) return;
    let pos = -1, m = 10, livres = 0;
    for (let i = 0; i < 81; i++) if (!b[i]) { const u = ~usados(i) & 1022; let n = 0; for (let x = u; x; x &= x - 1) n++; if (n < m) { m = n; pos = i; livres = u; if (n < 2) break; } }
    if (pos < 0) { quantas++; achada = [...b]; return; }
    for (let v = 1; v < 10; v++) if (livres & (1 << v)) { b[pos] = v; vai(); b[pos] = 0; }
  };
  vai();
  return quantas === 1 ? achada : null;
}

// ---------- campo minado ----------
/** -1 = fechada, -2 = bandeira, 0 a 8 = aberta. Devolve casas seguras (ou a menos arriscada, com o risco). */
export function campoMinado(t: readonly number[], largura: number, minas = 0): { seguras: number[]; minas: number[]; risco: number } {
  const alt = t.length / largura, viz = (i: number): number[] => { const l = Math.floor(i / largura), c = i % largura, s: number[] = [];
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && l + a >= 0 && l + a < alt && c + b >= 0 && c + b < largura) s.push((l + a) * largura + c + b); return s; };
  const mina = new Set<number>(), livre = new Set<number>();
  // Marca posta no lugar errado confunde mais do que ajuda: conta como fechada.
  const fechada = (i: number) => t[i] < 0;
  const fechadas = t.flatMap((v, i) => (v < 0 ? [i] : []));
  if (fechadas.length === t.length) return { seguras: [Math.floor(alt / 2) * largura + Math.floor(largura / 2)], minas: [], risco: 0 };
  type Regra = { c: Set<number>; n: number };
  let regras: Regra[] = [];
  for (let i = 0; i < t.length; i++) if (t[i] > 0) { const f = viz(i).filter(fechada); if (f.length) regras.push({ c: new Set(f), n: t[i] }); }
  for (let mudou = true, giro = 0; mudou && giro < 40; giro++) {
    mudou = false;
    for (const r of regras) {
      for (const c of [...r.c]) if (mina.has(c)) { r.c.delete(c); r.n--; mudou = true; } else if (livre.has(c)) { r.c.delete(c); mudou = true; }
      if (r.c.size && r.n <= 0) { for (const c of r.c) livre.add(c); mudou = true; } else if (r.c.size && r.n === r.c.size) { for (const c of r.c) mina.add(c); mudou = true; }
    }
    regras = regras.filter((r) => r.c.size);
    // Uma regra dentro da outra: a sobra vira regra nova.
    const novas: Regra[] = [];
    if (regras.length < 400) for (const a of regras) for (const b of regras) if (a !== b && a.c.size < b.c.size && [...a.c].every((x) => b.c.has(x))) {
      const c = new Set([...b.c].filter((x) => !a.c.has(x))), n = b.n - a.n;
      if (![...regras, ...novas].some((r) => r.n === n && r.c.size === c.size && [...c].every((x) => r.c.has(x)))) novas.push({ c, n });
    }
    if (novas.length) { regras.push(...novas); mudou = true; }
  }
  if (livre.size) return { seguras: [...livre], minas: [...mina], risco: 0 };
  // Sem certeza: conta todas as combinações da beira (até 18 casas por grupo).
  const beira = [...new Set(regras.flatMap((r) => [...r.c]))], risco = new Map<number, number>(); let esperadas = 0;
  const vistos = new Set<number>();
  for (const c0 of beira) {
    if (vistos.has(c0)) continue;
    const grupo = [c0]; vistos.add(c0);
    for (let k = 0; k < grupo.length; k++) for (const r of regras) if (r.c.has(grupo[k])) for (const x of r.c) if (!vistos.has(x)) { vistos.add(x); grupo.push(x); }
    const rs = regras.filter((r) => r.c.has(grupo[0]) || [...r.c].some((x) => grupo.includes(x)));
    if (grupo.length > 18) { for (const c of grupo) risco.set(c, Math.max(...rs.filter((r) => r.c.has(c)).map((r) => r.n / r.c.size))); continue; }
    let total = 0; const conta = new Map<number, number>(), v = new Map<number, number>();
    const p = 0.2 / 0.8;
    const vai = (k: number, peso: number): void => {
      for (const r of rs) { let n = 0, falta = 0; for (const x of r.c) { const y = v.get(x); if (y === undefined) falta++; else n += y; } if (n > r.n || n + falta < r.n) return; }
      if (k === grupo.length) { total += peso; for (const c of grupo) if (v.get(c)) conta.set(c, (conta.get(c) ?? 0) + peso); return; }
      for (const y of [0, 1]) { v.set(grupo[k], y); vai(k + 1, y ? peso * p : peso); } v.delete(grupo[k]);
    };
    vai(0, 1);
    for (const c of grupo) { const r = total ? (conta.get(c) ?? 0) / total : 0.5; risco.set(c, r); esperadas += r; }
  }
  const fora = fechadas.filter((c) => !risco.has(c) && !mina.has(c));
  const geral = fora.length ? (minas ? Math.max(0.01, Math.min(1, (minas - mina.size - esperadas) / fora.length)) : 0.2) : 1;
  for (const c of fora) risco.set(c, geral);
  const certas = [...risco].filter(([, r]) => r === 0).map(([c]) => c);
  if (certas.length) return { seguras: certas, minas: [...mina], risco: 0 };
  const [melhor] = [...risco].sort((a, b) => a[1] - b[1]);
  return melhor ? { seguras: [melhor[0]], minas: [...mina], risco: melhor[1] } : { seguras: [], minas: [...mina], risco: 1 };
}

// ---------- Termo ----------
export type Cor = "certa" | "lugar" | "nao";
export function coresDoTermo(chute: string, certa: string): Cor[] {
  const s: Cor[] = [...chute].map((c, i) => (certa[i] === c ? "certa" : "nao")), sobra = [...certa].filter((c, i) => chute[i] !== c);
  [...chute].forEach((c, i) => { if (s[i] === "certa") return; const k = sobra.indexOf(c); if (k >= 0) { s[i] = "lugar"; sobra.splice(k, 1); } });
  return s;
}
export const cabemNoTermo = (palavras: readonly string[], feitos: readonly { palavra: string; cores: Cor[] }[]): string[] =>
  palavras.filter((p) => feitos.every((f) => coresDoTermo(f.palavra, p).every((c, i) => c === f.cores[i])));
/** O chute que mais divide o que ainda cabe. */
export function termo(palavras: readonly string[], feitos: readonly { palavra: string; cores: Cor[] }[], resta: number): string | null {
  const cabem = cabemNoTermo(palavras, feitos); if (cabem.length <= 2 || resta <= 1) return cabem[0] ?? null;
  if (!feitos.length) return palavras.includes("serao") ? "serao" : palavras.includes("areio") ? "areio" : cabem[0];
  let melhor = cabem[0], m = -1; const dentro = new Set(cabem);
  for (const p of cabem.length < 60 ? palavras : cabem.slice(0, 400)) {
    const g = new Map<string, number>(); for (const c of cabem) { const k = coresDoTermo(p, c).join(); g.set(k, (g.get(k) ?? 0) + 1); }
    let h = dentro.has(p) ? 0.05 : 0; for (const n of g.values()) h -= (n / cabem.length) * Math.log2(n / cabem.length);
    if (h > m) { m = h; melhor = p; }
  }
  return melhor;
}

// ---------- poker (Texas hold'em) ----------
const VAL = "23456789TJQKA";
/** "As", "Td" → 0 a 51, ou -1. */
export function carta(t: string): number { const s = t.trim().replace(/^10/, "T"), v = VAL.indexOf(s[0]?.toUpperCase()), n = "shdc".indexOf(s[1]?.toLowerCase()); return v < 0 || n < 0 || s.length !== 2 ? -1 : v * 4 + n; }
/** Quanto vale a melhor mão de 5 entre 5 a 7 cartas. Maior ganha. */
export function forcaDaMao(cs: readonly number[]): number {
  const n = new Array<number>(13).fill(0), naipe: number[][] = [[], [], [], []];
  for (const c of cs) { n[c >> 2]++; naipe[c & 3].push(c >> 2); }
  const reta = (vs: Iterable<number>): number => { const s = new Set(vs); if (s.has(12)) s.add(-1); for (let t = 12; t >= 3; t--) if ([0, 1, 2, 3, 4].every((k) => s.has(t - k))) return t; return -1; };
  const nota = (tipo: number, ...v: number[]) => v.concat(0, 0, 0, 0, 0).slice(0, 5).reduce((s, x) => s * 13 + x, tipo);
  const cor = naipe.find((x) => x.length > 4); if (cor) { const r = reta(cor); if (r >= 0) return nota(8, r); }
  const por = [...n.keys()].filter((v) => n[v]).sort((a, b) => n[b] - n[a] || b - a), altas = (fora: number[], q: number) => [...n.keys()].filter((v) => n[v] && !fora.includes(v)).sort((a, b) => b - a).slice(0, q);
  if (n[por[0]] === 4) return nota(7, por[0], ...altas([por[0]], 1));
  const par2 = por.slice(1).filter((v) => n[v] > 1).sort((a, b) => b - a)[0];
  if (n[por[0]] === 3 && par2 !== undefined) return nota(6, por[0], par2);
  if (cor) return nota(5, ...cor.sort((a, b) => b - a).slice(0, 5));
  const r = reta(cs.map((c) => c >> 2)); if (r >= 0) return nota(4, r);
  if (n[por[0]] === 3) return nota(3, por[0], ...altas([por[0]], 2));
  if (n[por[0]] === 2 && par2 !== undefined) return nota(2, por[0], par2, ...altas([por[0], par2], 1));
  if (n[por[0]] === 2) return nota(1, por[0], ...altas([por[0]], 3));
  return nota(0, ...altas([], 5));
}
/** Chance de ganhar (0 a 1) contra `rivais` mãos ao acaso. */
export function chanceNoPoker(minhas: readonly number[], mesa: readonly number[], rivais: number, vezes = 3000, sorte: () => number = Math.random): number {
  const resto = Array.from({ length: 52 }, (_, i) => i).filter((c) => !minhas.includes(c) && !mesa.includes(c)); let g = 0;
  for (let v = 0; v < vezes; v++) {
    const q = 5 - mesa.length + rivais * 2;
    for (let i = 0; i < q; i++) { const j = i + Math.floor(sorte() * (resto.length - i)); [resto[i], resto[j]] = [resto[j], resto[i]]; }
    const m = [...mesa, ...resto.slice(0, 5 - mesa.length)], eu = forcaDaMao([...minhas, ...m]); let iguais = 1, perdi = false;
    for (let r = 0; r < rivais && !perdi; r++) { const k = 5 - mesa.length + r * 2, f = forcaDaMao([resto[k], resto[k + 1], ...m]); if (f > eu) perdi = true; else if (f === eu) iguais++; }
    if (!perdi) g += 1 / iguais;
  }
  return g / vezes;
}
export interface MesaDePoker { minhas: string[]; mesa: string[]; pote: number; pagar: number; rivais: number }
/** O que fazer e por quê. `chance` já leva em conta quantos jogam. */
export function poker(m: MesaDePoker, sorte?: () => number): { acao: "desistir" | "passar" | "pagar" | "aumentar"; chance: number; porque: string } | null {
  const a = m.minhas.map(carta), b = m.mesa.map(carta), todas = [...a, ...b];
  if (a.length !== 2 || ![0, 3, 4, 5].includes(b.length) || todas.includes(-1) || new Set(todas).size !== todas.length) return null;
  const rivais = Math.max(1, Math.min(8, Math.round(m.rivais) || 1)), chance = chanceNoPoker(a, b, rivais, 3000, sorte), justa = 1 / (rivais + 1), pct = `${Math.round(chance * 100)}% de chance`;
  const preco = m.pagar > 0 ? m.pagar / (m.pote + m.pagar) : 0;
  if (chance > Math.min(0.8, justa * 1.6 + 0.08) && chance > preco + 0.1) return { acao: "aumentar", chance, porque: `${pct}: mão forte` };
  if (!m.pagar) return { acao: "passar", chance, porque: `${pct}: de graça, só passo` };
  // Quem aposta costuma ter mão melhor que uma ao acaso: exige uma folga sobre o preço.
  return chance > preco + 0.05 ? { acao: "pagar", chance, porque: `${pct}, e pagar pede ${Math.round(preco * 100)}%` } : { acao: "desistir", chance, porque: `${pct}, e pagar pede ${Math.round(preco * 100)}%` };
}
