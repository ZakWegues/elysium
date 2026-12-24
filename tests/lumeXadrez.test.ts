import { describe, expect, it } from "vitest";
import { casaDe, chaveDaPosicao, deFen, emXeque, fazer, INICIO, lances, melhorLance, textoDoLance, type Posicao } from "../src/services/lume/jogos/xadrez";

const perft = (p: Posicao, f: number): number => (f === 0 ? 1 : lances(p).reduce((s, l) => s + (f === 1 ? 1 : perft(fazer(p, l), f - 1)), 0));

describe("xadrez do Lume", () => {
  // Números conhecidos: provam roque, passante, promoção e xeque descoberto.
  it.each([
    [INICIO, 3, 8902],
    ["r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 3, 97862],
    ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 4, 43238],
    ["r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 3, 9467],
    ["rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 3, 62379],
  ])("conta os lances certos: %s", (fen, f, n) => { expect(perft(deFen(fen), f)).toBe(n); }, 30_000);

  it.each([
    ["mate em 1", "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "d1d8"],
    ["mate em 2", "kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1", "a1a6"],
    ["garfo de cavalo", "q3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", "b5c7"],
  ])("acha %s", async (_n, fen, certo) => { expect(textoDoLance((await melhorLance(deFen(fen), 800))!.lance)).toBe(certo); });

  it("mata com rei e dama contra rei", async () => {
    let p = deFen("8/8/8/4k3/8/8/8/3QK3 w - - 0 1"); const vistas: string[] = [];
    for (let i = 0; i < 60; i++) { vistas.push(chaveDaPosicao(p)); const e = await melhorLance(p, 120, vistas); if (!e) break; p = fazer(p, e.lance); }
    expect(lances(p)).toHaveLength(0); expect(emXeque(p)).toBe(true);
  }, 30_000);

  it("ganha de quem joga ao acaso", async () => {
    let x = 7; const sorte = () => (x = (x * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < 3; j++) {
      let p = deFen(INICIO); const vistas: string[] = [], eu = j % 2 === 0; let i = 0;
      for (; i < 200; i++) {
        vistas.push(chaveDaPosicao(p));
        const ls = lances(p); if (!ls.length) break;
        p = fazer(p, p.brancas === eu ? (await melhorLance(p, 60, vistas))!.lance : ls[Math.floor(sorte() * ls.length)]);
      }
      expect(lances(p)).toHaveLength(0); expect(emXeque(p)).toBe(true); expect(p.brancas).toBe(!eu);
    }
  }, 60_000);
  it("lê os nomes das casas", () => { expect(casaDe("a8")).toBe(0); expect(casaDe("h1")).toBe(63); });
});
