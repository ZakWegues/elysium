import { readFileSync } from "fs";
import { join } from "path";
import { runInNewContext } from "vm";
import { describe, expect, it } from "vitest";
import { JOGOS_DO_LUME } from "../src/services/biblioteca/comLume";

/** A aba Jogos do painel: as contas de cor e os textos, sem a tela. */
const codigo = readFileSync(join(__dirname, "../src/renderer/dashboard/js/jogos.js"), "utf8");
const lugares: Record<string, { innerHTML: string; dataset: object; parentElement: { hidden?: boolean } }> = {};
const lugar = (id: string) => (lugares[id] ??= Object.assign({ innerHTML: "", dataset: {}, parentElement: {} }, { contains: () => false, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} }));
const documento = { addEventListener() {}, getElementById: lugar, activeElement: null, querySelectorAll: () => [] };
const ui = readFileSync(join(__dirname, "../src/renderer/dashboard/js/ui.js"), "utf8").match(/const uSeg = .*/)![0];
const t = runInNewContext(`${ui}\n${codigo}\n;({ jgTom, jgTempo, jgQuando, jgAte, jgReais, jgEspaco, JG_LUME, JG_ORDEM_LUME, JG_DESENHOS, jgAlvo, jg, jgPintarMeus, jgPintarLume, jgPintarOfertas })`, {
  document: documento, localStorage: { getItem: () => null }, setInterval() {}, console, IntersectionObserver: class { observe() {} unobserve() {} },
  escHtml: (s: unknown) => String(s), ico: (n: string) => `[${n}]`, uImagem: () => "", uDesenho: () => "", dobrar: (s: string) => s.toLowerCase(),
}) as {
  jgTom(c: string, tom: string): string; jgTempo(ms: number): string; jgQuando(ms: number): string; jgAte(ms: number): string; jgReais(v: number): string; jgEspaco(b: number): string;
  JG_LUME: Record<string, unknown>; JG_ORDEM_LUME: string[]; JG_DESENHOS: Record<string, () => string>;
  jgAlvo(t: string): number | null; jg: { r: unknown; busca: string; lume: unknown; meuPedido: string; oferta: string }; jgPintarMeus(): void; jgPintarLume(): void; jgPintarOfertas(): void;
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
  const jogo = (i: number) => ({ id: `j${i}`, nome: `Jogo ${i}`, loja: "steam", total: 0, semana: 0, ultimaVez: i, favorito: false, escondido: false, aberto: false });
  const retrato = (n: number, x = {}) => ({ jogos: Array.from({ length: n }, (_, i) => jogo(i)), achados: [], desejos: [], destaque: n ? { tipo: "ultimo", id: "j0" } : null, ofertas: { gratis: [], emBreve: [], promocoes: [], em: 1, velha: false }, ...x });
  it("a lista encolhe com uma busca escrita: o campo some e a busca vai junto", () => {
    t.jg.r = retrato(8); t.jg.busca = "zzz"; t.jgPintarMeus();
    expect(lugar("jg-meus-topo").innerHTML).toContain("<input");
    expect(lugar("jg-meus").innerHTML).toContain("Nada com esse nome");
    t.jg.r = retrato(7); t.jgPintarMeus();
    expect(t.jg.busca).toBe("");
    expect(lugar("jg-meus").innerHTML).toContain("Jogo 6");
  });
  it("poucos jogos: o do topo não se repete, e sozinho a parte some", () => {
    t.jg.r = retrato(2); t.jgPintarMeus();
    expect(lugar("jg-meus").innerHTML).not.toContain("Jogo 0");
    expect(lugar("jg-meus").innerHTML).toContain("Jogo 1");
    expect(lugar("jg-meus-topo").innerHTML).toContain("Os outros");
    t.jg.r = retrato(1); t.jgPintarMeus();
    expect(lugar("jg-meus").parentElement.hidden).toBe(true);
    // Com o de graça no topo, todos ficam na lista.
    t.jg.r = retrato(2, { destaque: { tipo: "gratis", jogo: { nome: "X" } } }); t.jgPintarMeus();
    expect(lugar("jg-meus").innerHTML).toContain("Jogo 0");
    expect(lugar("jg-meus").parentElement.hidden).toBe(false);
  });
  it("a pergunta e o erro do Lume aparecem na aba; o erro, só do que foi pedido aqui", () => {
    const mostra = (l: object, meu = "") => { t.jg.lume = { pedido: "Joga damas", confirma: "", pergunta: "", fim: null, trabalhando: false, ...l }; t.jg.meuPedido = meu; t.jgPintarLume(); return lugar("jg-lume-agora").innerHTML; };
    expect(mostra({ trabalhando: true, confirma: "Esta mesa é de fichas de brincadeira?" })).toMatch(/Esta mesa é de fichas.*Responder/s);
    expect(mostra({ fim: { fim: "erro", texto: "Não achei o tabuleiro." } }, "Joga damas")).toContain("Não achei o tabuleiro.");
    expect(mostra({ fim: { fim: "erro", texto: "Não achei o tabuleiro." } })).toBe("");
    expect(mostra({ fim: { fim: "feito", texto: "Ganhei." } }, "Joga damas")).toBe("");
  });
  it("o de graça do topo não se repete, e o que ainda vem ocupa uma linha só", () => {
    const g = (nome: string) => ({ nome, de: 50, inicio: Date.now(), fim: Date.now(), imagem: null, url: "https://x", surpresa: false }), jogo = g("Topo");
    t.jg.r = retrato(0, { destaque: { tipo: "gratis", jogo }, ofertas: { gratis: [jogo], emBreve: [g("Depois")], promocoes: [], em: 1, velha: false } }); t.jg.oferta = "gratis"; t.jgPintarOfertas();
    expect(lugar("jg-loja").innerHTML).not.toContain("Topo");
    expect(lugar("jg-loja").innerHTML).toMatch(/Depois<\/b><small>De graça a partir de/);
  });
  it("o preço para avisar: ponto de milhar não vira centavo", () => {
    expect(["", "50", "49,90", "49.90", "1.000", "R$ 1.234,56"].map(t.jgAlvo)).toEqual([null, 50, 49.9, 49.9, 1000, 1234.56]);
    for (const x of ["abc", "1,2,3", "0"]) expect(t.jgAlvo(x), x).toBeNaN();
  });
});
