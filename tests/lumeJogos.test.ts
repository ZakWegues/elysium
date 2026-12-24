import { describe, expect, it } from "vitest";
import { campoMinado, carta, chanceNoPoker, coresDoTermo, damas, fazerDamas, forcaDaMao, jogar2048, lancesDeDamas, mover2048, poker, quemGanhouVelha, sudoku, termo, velha, type Damas } from "../src/services/lume/jogos/cabecas";

const acaso = (s: number) => { let x = s; return () => (x = (x * 16807) % 2147483647) / 2147483647; };

describe("jogos do Lume", () => {
  it("jogo da velha: nunca perde, começando ou não", () => {
    for (const eu of ["X", "O"] as const) {
      const vai = (t: string[], vez: string): void => {
        const g = quemGanhouVelha(t); if (g) { expect(g).toBe(eu); return; } if (t.every(Boolean)) return;
        if (vez === eu) { const n = [...t]; n[velha(t, eu)] = eu; vai(n, vez === "X" ? "O" : "X"); }
        else t.forEach((v, i) => { if (!v) { const n = [...t]; n[i] = vez; vai(n, vez === "X" ? "O" : "X"); } });
      };
      vai(Array(9).fill(""), "X");
    }
  });
  const inicioDamas = (): Damas => Array.from({ length: 64 }, (_, i) => { const l = i >> 3; return ((l + i) & 1) === 0 ? 0 : l < 3 ? -1 : l > 4 ? 1 : 0; });
  it("damas: sete lances no começo, captura obrigatória e da maioria", () => {
    expect(lancesDeDamas(inicioDamas(), 1)).toHaveLength(7);
    const b: Damas = Array(64).fill(0); b[56] = 1; b[49] = -1; b[35] = -1; b[47] = 1; b[38] = -1;
    const ls = lancesDeDamas(b, 1); expect(ls).toHaveLength(1); expect(ls[0].comidas).toEqual([49, 35]); expect(ls[0].caminho).toEqual([56, 42, 28]);
  });
  it("damas: ganha de quem joga ao acaso", () => {
    const s = acaso(3); let ganhou = 0;
    for (let j = 0; j < 4; j++) {
      let b = inicioDamas(), eu = true;
      for (let i = 0; i < 160; i++) {
        const ls = lancesDeDamas(b, eu ? 1 : -1); if (!ls.length) { if (!eu) ganhou++; break; }
        b = fazerDamas(b, eu ? damas(b, 25)! : ls[Math.floor(s() * ls.length)]); eu = !eu;
      }
    }
    expect(ganhou).toBe(4);
  }, 60_000);
  it("2048: junta certo e passa de 512", () => {
    expect(mover2048([2, 2, 2, 2, 0, 4, 4, 8, 2, 0, 0, 2, 0, 0, 0, 0], "left")).toEqual([4, 4, 0, 0, 8, 8, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]);
    const s = acaso(11); let bons = 0;
    const nova = (t: number[]) => { const v = t.flatMap((x, i) => (x ? [] : [i])); t[v[Math.floor(s() * v.length)]] = s() < 0.9 ? 2 : 4; };
    for (let j = 0; j < 2; j++) {
      let t = Array<number>(16).fill(0); nova(t); nova(t);
      for (let d = jogar2048(t); d && Math.max(...t) < 512; d = jogar2048(t)) { t = mover2048(t, d); nova(t); }
      if (Math.max(...t) > 511) bons++;
    }
    expect(bons).toBe(2);
  }, 120_000);
  it("sudoku: resolve, e recusa número lido errado", () => {
    const t = "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
    const r = sudoku([...t].map(Number))!; expect(r.join("")).toBe("534678912672195348198342567859761423426853791713924856961537284287419635345286179");
    expect(sudoku([5, 5, ...[...t].slice(2).map(Number)])).toBeNull();
    expect(sudoku(Array(81).fill(0))).toBeNull();
  });
  it("campo minado: nunca abre uma mina quando diz que é seguro", () => {
    const s = acaso(5); let ganhou = 0;
    for (let j = 0; j < 40; j++) {
      const L = 9, minas = new Set<number>(); while (minas.size < 10) { const c = Math.floor(s() * 81); if (c !== 40 && ![30, 31, 32, 39, 41, 48, 49, 50].includes(c)) minas.add(c); }
      const viz = (i: number) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [Math.floor(i / L) + a, (i % L) + b])).filter(([l, c]) => l >= 0 && l < 9 && c >= 0 && c < 9).map(([l, c]) => l * L + c).filter((x) => x !== i);
      const t = Array<number>(81).fill(-1);
      const abre = (c: number): void => { if (t[c] >= 0) return; t[c] = viz(c).filter((x) => minas.has(x)).length; if (!t[c]) viz(c).forEach(abre); };
      for (;;) {
        const r = campoMinado(t, L, 10), c = r.seguras[0];
        if (minas.has(c)) { expect(r.risco).toBeGreaterThan(0); break; }
        for (const x of r.risco ? [c] : r.seguras) { expect(!r.risco && minas.has(x)).toBe(false); if (!minas.has(x)) abre(x); }
        if (t.filter((v) => v < 0).length === 10) { ganhou++; break; }
      }
    }
    expect(ganhou).toBeGreaterThan(28);
  });
  it("Termo: letra repetida e chute que cabe", () => {
    expect(coresDoTermo("arara", "carta")).toEqual(["lugar", "lugar", "nao", "nao", "certa"]);
    const l = ["carta", "certa", "corta", "curta", "porta", "torta", "morta", "serao"];
    for (const certa of l) { const f: { palavra: string; cores: ReturnType<typeof coresDoTermo> }[] = []; let ok = false;
      for (let i = 0; i < 6 && !ok; i++) { const p = termo(l, f, 6 - i)!; ok = p === certa; f.push({ palavra: p, cores: coresDoTermo(p, certa) }); } expect(ok).toBe(true); }
  });
  it("poker: ordem das mãos e decisões", () => {
    const m = (t: string) => forcaDaMao(t.split(" ").map(carta));
    const ordem = ["As Kd 9h 7c 3s", "2s 2d 9h 7c 3s", "2s 2d 3h 3c 9s", "2s 2d 2h 7c 3s", "As 2d 3h 4c 5s", "2s 9s 4s Ks 7s", "2s 2d 2h 3c 3s", "2s 2d 2h 2c 3s", "As 2s 3s 4s 5s", "As Ks Qs Js Ts"].map(m);
    for (let i = 1; i < ordem.length; i++) expect(ordem[i]).toBeGreaterThan(ordem[i - 1]);
    expect(chanceNoPoker([carta("As"), carta("Ah")], [], 1, 6000, acaso(9))).toBeCloseTo(0.85, 1);
    expect(poker({ minhas: ["As", "Ah"], mesa: [], pote: 30, pagar: 20, rivais: 2 }, acaso(1))!.acao).toBe("aumentar");
    expect(poker({ minhas: ["7s", "2h"], mesa: ["Ad", "Kc", "Qd"], pote: 40, pagar: 40, rivais: 2 }, acaso(1))!.acao).toBe("desistir");
    expect(poker({ minhas: ["7s", "2h"], mesa: ["Ad", "Kc", "Qd"], pote: 40, pagar: 0, rivais: 2 }, acaso(1))!.acao).toBe("passar");
    expect(poker({ minhas: ["7s", "7s"], mesa: [], pote: 1, pagar: 0, rivais: 1 })).toBeNull();
  });
});
