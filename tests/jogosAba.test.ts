import { readFileSync } from "fs";
import { join } from "path";
import { runInNewContext } from "vm";
import { describe, expect, it } from "vitest";
import { JOGOS_DO_LUME } from "../src/services/biblioteca/comLume";

/** A aba Jogos do painel: as contas de cor e os textos, sem a tela. */
const codigo = readFileSync(join(__dirname, "../src/renderer/dashboard/js/jogos.js"), "utf8");
const nada = { addEventListener() {}, getElementById: () => nada };
const t = runInNewContext(`${codigo}\n;({ jgTom, jgTempo, jgQuando, jgAte, jgReais, jgEspaco, JG_LUME, JG_ORDEM_LUME, JG_DESENHOS })`, {
  document: nada, localStorage: { getItem: () => null }, setInterval() {}, console,
}) as {
  jgTom(c: string, tom: string): string; jgTempo(ms: number): string; jgQuando(ms: number): string; jgAte(ms: number): string; jgReais(v: number): string; jgEspaco(b: number): string;
  JG_LUME: Record<string, unknown>; JG_ORDEM_LUME: string[]; JG_DESENHOS: Record<string, () => string>;
};
const luz = (c: number[]) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
const razao = (a: number[], b: number[]) => { const [x, y] = [luz(a), luz(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const rgb = (s: string) => s.match(/\d+/g)!.map(Number);

describe("aba Jogos", () => {
  it("qualquer cor de capa deixa o texto branco e o botão legíveis", () => {
    for (const c of ["#FFFFFF", "#000000", "#FFFF00", "#00FF00", "#0000FF", "#FF0000", "#7F7F7F", "#1F8FB8", "#FFB347"]) {
      expect(razao(rgb(t.jgTom(c, "fundo")), [255, 255, 255]), c).toBeGreaterThan(4.5);
      expect(razao(rgb(t.jgTom(c, "luz")), [20, 16, 26]), c).toBeGreaterThan(4.5);
    }
  });
  it("tempo, dia, espaço e preço em palavras simples", () => {
    const min = 60_000, agora = new Date(); agora.setHours(12, 0, 0, 0);
    expect([20_000, 45 * min, 60 * min, 200 * min, 700 * min].map(t.jgTempo)).toEqual(["menos de 1 min", "45 min", "1 h", "3 h 20 min", "11 h"]);
    expect([0, 1, 5].map((d) => t.jgQuando(agora.getTime() - d * 86_400_000))).toEqual(["hoje", "ontem", "há 5 dias"]);
    expect(t.jgAte(agora.getTime() + 86_400_000)).toBe("amanhã, 12h");
    expect(t.jgEspaco(3.5 * 2 ** 30)).toBe("3,5 GB");
    expect(t.jgReais(0)).toBe("De graça");
    expect(t.jgReais(9.99).replace(/\s/g, " ")).toBe("R$ 9,99");
  });
  it("os jogos do Lume são os mesmos do PC, cada um com o seu desenho", () => {
    expect([...t.JG_ORDEM_LUME]).toEqual([...JOGOS_DO_LUME]);
    for (const id of JOGOS_DO_LUME) { expect(t.JG_LUME[id], id).toBeTruthy(); expect(t.JG_DESENHOS[id]!(), id).toMatch(/^<svg.*<\/svg>$/); }
  });
});
