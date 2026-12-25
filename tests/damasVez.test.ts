import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fazerDamas, lancesDeDamas, type Damas, type LanceDeDamas } from "../src/services/lume/jogos/cabecas";
import { jogar, type OpcoesDoJogo } from "../src/services/lume/jogos/jogar";
import { jogoDoPedido } from "../src/services/lume/jogos/pedido";

/** 25/12: de quem é a vez nas damas. O tabuleiro vai direto, sem desenho: a leitura da foto tem os testes dela. */
type Foto = { w: number; h: number; b: Damas };
vi.mock("../src/services/lume/jogos/cabecas", async (original) => {
  const c = await original<typeof import("../src/services/lume/jogos/cabecas")>(); let s = 3;
  return { ...c, damas: (b: Damas) => { const ls = c.lancesDeDamas(b, 1); s = (s * 16807) % 2147483647; return ls[s % ls.length] ?? null; } };
});
vi.mock("../src/services/lume/jogos/grade", async (original) => ({
  ...(await original<typeof import("../src/services/lume/jogos/grade")>()),
  acharXadrezado: () => ({ x: 0, y: 0, w: 800, h: 800, col: 8, lin: 8 }), aprenderFundo: () => null,
  centro: (_g: unknown, i: number) => ({ x: (i & 7) * 100 + 50, y: (i >> 3) * 100 + 50 }),
}));
vi.mock("../src/services/lume/jogos/pecas", () => ({
  Pecas: class {
    valida = true; brancas = true; casas: string[];
    constructor(im: Foto) { this.casas = this.ler(im); }
    get ocupadas() { return this.casas.flatMap((x, i) => (x === "." ? [] : [i])); }
    ler(im: Foto) { return im.b.map((x) => (x > 0 ? "b" : x < 0 ? "p" : ".")); }
  },
}));

const COMECO: Damas = Array.from({ length: 64 }, (_, i) => (((i >> 3) + i) % 2 ? (i < 24 ? -1 : i > 39 ? 1 : 0) : 0));

/** `demora`: quanto o outro pensa depois do meu lance n. Para ao chegar a `max` lances meus. */
async function partida(inicio: Damas, demora: (n: number) => number, max: number, escolhe?: (b: Damas) => LanceDeDamas | undefined) {
  let b = [...inicio], sel: number[] = [], minha = true, meus = 0, foraDaVez = 0, x = 7;
  const fim = new AbortController();
  const outro = () => { const ls = lancesDeDamas(b, -1); x = (x * 16807) % 2147483647; if (ls.length) { b = fazerDamas(b, escolhe?.(b) ?? ls[x % ls.length]); minha = true; } };
  const clicar = (casa: number) => {
    if (!minha) { foraDaVez++; return; }
    sel.push(casa);
    const ls = lancesDeDamas(b, 1).filter((l) => sel.every((k, i) => l.caminho[i] === k));
    if (!ls.length) sel = sel.slice(-1);
    else if (ls[0].caminho.length === sel.length) { b = fazerDamas(b, ls[0]); sel = []; minha = false; if (++meus >= max) fim.abort(); setTimeout(outro, demora(meus)); }
  };
  const d = {
    pedido: "joga damas", conversa: [], sinal: fim.signal, pid: 0, cor: "#fff", ms: 0, narrar: async () => {}, avisar: () => {}, desenhar: () => {}, liberarPonto: async () => {}, confirmar: async () => true,
    folha: () => "", abrirFoto: (): Foto => ({ w: 800, h: 800, b: [...b] }), ver: async () => ({}),
    maos: { pedir: async (c: string, o: { x: number; y: number }) => {
      if (c === "foto") return { jpg: "", w: 800, h: 800 };
      if (c === "clicar") { clicar(Math.floor(o.y / 100) * 8 + Math.floor(o.x / 100)); return {}; }
      return { titulo: "Damas", processo: "app", textos: [], elementos: [], url: "" };
    } },
  };
  let r: { fim: string; texto: string } | null = null;
  void jogar({ ...jogoDoPedido("joga damas")!, facil: true }, d as unknown as OpcoesDoJogo).then((q) => { r = q; });
  for (let i = 0; i < 9000 && !r; i++) await vi.advanceTimersByTimeAsync(100);
  return { r: r as { fim: string; texto: string } | null, meus, foraDaVez, minha, posso: lancesDeDamas(b, 1).length };
}

describe("damas: de quem é a vez", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("o outro pensa mais de um minuto: espera, sem clicar na vez dele", async () => {
    const p = await partida(COMECO, (n) => (n === 2 ? 75_000 : 200), 6);
    expect(p.foraDaVez).toBe(0);
    expect(p.meus).toBe(6);
  });

  it("o outro foi embora: para depois de 10 minutos e diz por quê", async () => {
    const p = await partida(COMECO, () => 1e9, 6);
    expect(p.foraDaVez).toBe(0);
    expect(p.r).toEqual({ fim: "parado", texto: "O outro lado ficou 10 minutos sem jogar, então parei." });
  });

  it("a resposta que deixa o outro sem lance não é vitória minha: a vez é minha e a partida segue", async () => {
    const b: Damas = Array(64).fill(0); b[33] = -1; for (const i of [49, 58, 30, 60, 62, 56]) b[i] = 1;
    const trava = (y: Damas) => lancesDeDamas(y, -1).find((l) => !lancesDeDamas(fazerDamas(y, l), -1).length);
    const p = await partida(b, () => 0, 25, trava);
    expect(p.r?.texto ?? "").toMatch(/Ganhei/);
    expect({ minha: p.minha, posso: p.posso }).not.toEqual({ minha: true, posso: expect.any(Number) });
  });
});
