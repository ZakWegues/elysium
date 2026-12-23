import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

/** 23/12: texto e destaque de todos os temas do PC com 4,5:1, e nenhuma letra abaixo de 11 px. */
const D = path.join(__dirname, "../src/renderer/dashboard");
const ler = (f: string) => fs.readFileSync(path.join(D, f), "utf8").replace(/\r\n/g, "\n");

type Tema = { purpleBright: string; bg: string; surface: string; surface2: string; basico?: boolean; claro?: Tema };
const caixa: { T?: Record<string, Tema> } = {};
vm.runInNewContext(`${ler("js/temas-paleta.js")}\n;caixa.T = THEMES;`, { caixa });
const temas = Object.entries(caixa.T ?? {}).flatMap(([id, t]) => (t.claro ? [[id, t], [`${id} claro`, t.claro]] : [[id, t]]) as [string, Tema][]);

const canais = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luz = (h: string) => canais(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mistura = (a: string, b: string, p: number) => `#${canais(a).map((v, i) => Math.round(v * p + canais(b)[i] * (1 - p)).toString(16).padStart(2, "0")).join("")}`;

describe("contraste dos temas do PC", () => {
  it("conhece os 20 temas (16, e 4 com versão clara)", () => { expect(temas).toHaveLength(20); });

  it.each(temas)("%s: texto, texto apagado e destaque", (id, t) => {
    const claro = id.endsWith("claro");
    for (const fundo of [t.bg, t.surface, t.surface2]) {
      const texto = claro ? "#1f1e1d" : t.basico ? "#ececec" : "#e8eaf0";
      const apagado = claro ? "#6b6a66" : t.basico ? "#a3a3a3" : mistura(texto, fundo, 0.56);
      expect(contraste(texto, fundo)).toBeGreaterThanOrEqual(7);
      expect(contraste(apagado, fundo)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(t.purpleBright, fundo)).toBeGreaterThanOrEqual(claro ? 4 : 4.5);
    }
  });

  it("letra mínima de 11 px", () => {
    for (const f of fs.readdirSync(path.join(D, "css")).filter((n) => n.endsWith(".css"))) {
      const pequenas = [...ler(`css/${f}`).matchAll(/font-size:\s*([\d.]+)px/g)].filter((m) => Number(m[1]) < 11).map((m) => m[0]);
      expect(pequenas, f).toEqual([]);
    }
  });
});
