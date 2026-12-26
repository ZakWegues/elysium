import { beforeEach, describe, expect, it } from "vitest";
import { acharXadrezado, aprenderFundo, type Imagem } from "../src/services/lume/jogos/grade";
import { esquecerTemas, Pecas } from "../src/services/lume/jogos/pecas";
import { jogar, type OpcoesDoJogo } from "../src/services/lume/jogos/jogar";
import { jogoDoPedido } from "../src/services/lume/jogos/pedido";
import { fazerDamas, lancesDeDamas, type Damas } from "../src/services/lume/jogos/cabecas";
import { deFen, fazer, INICIO, lances, textoDoLance, type Posicao } from "../src/services/lume/jogos/xadrez";

/** Tabuleiros desenhados aqui, em temas bem diferentes: a leitura não pode depender da cor nem do desenho. */
type Cor = [number, number, number];
interface Tema { clara: Cor; escura: Cor; branca: Cor; preta: Cor; textura: number; moldura: boolean; figura: "classica" | "boneco"; lado: number }
const TEMAS: Record<string, Tema> = {
  "verde clássico": { clara: [235, 236, 208], escura: [115, 149, 82], branca: [249, 249, 249], preta: [87, 84, 82], textura: 0, moldura: false, figura: "classica", lado: 90 },
  "bonecos em pedra": { clara: [205, 200, 184], escura: [128, 128, 124], branca: [226, 218, 190], preta: [52, 104, 50], textura: 16, moldura: true, figura: "boneco", lado: 110 },
  "neon no escuro": { clara: [58, 44, 92], escura: [30, 24, 52], branca: [90, 240, 245], preta: [225, 40, 140], textura: 4, moldura: false, figura: "classica", lado: 72 },
  "madeira": { clara: [224, 188, 136], escura: [168, 118, 72], branca: [252, 244, 226], preta: [48, 32, 24], textura: 12, moldura: true, figura: "boneco", lado: 64 },
  "gelo, tudo claro": { clara: [236, 244, 250], escura: [178, 202, 222], branca: [255, 255, 255], preta: [92, 122, 168], textura: 6, moldura: false, figura: "classica", lado: 100 },
};
const elipse = (u: number, v: number, x: number, y: number, a: number, b: number) => ((u - x) / a) ** 2 + ((v - y) / b) ** 2 <= 1;
/** Uma silhueta para cada peça, de 0 a 1. */
const FORMA: Record<string, (u: number, v: number) => boolean> = {
  // Damas: a comum e a coroada.
  d: (u, v) => elipse(u, v, 0.5, 0.5, 0.38, 0.36), e: (u, v) => elipse(u, v, 0.5, 0.5, 0.38, 0.36),
  p: (u, v) => elipse(u, v, 0.5, 0.4, 0.13, 0.13) || (v > 0.5 && v < 0.85 && Math.abs(u - 0.5) < 0.08 + (v - 0.5) * 0.45),
  r: (u, v) => (v > 0.28 && v < 0.85 && Math.abs(u - 0.5) < 0.17) || (v > 0.16 && v < 0.3 && Math.abs(u - 0.5) < 0.26 && (u * 10) % 2 < 1.3) || (v > 0.74 && v < 0.86 && Math.abs(u - 0.5) < 0.28),
  n: (u, v) => elipse(u, v, 0.42, 0.34, 0.22, 0.13) || (v > 0.3 && v < 0.85 && u > 0.44 - (v - 0.3) * 0.25 && u < 0.74),
  b: (u, v) => elipse(u, v, 0.5, 0.42, 0.14, 0.26) || (v > 0.72 && v < 0.85 && Math.abs(u - 0.5) < 0.3) || elipse(u, v, 0.5, 0.13, 0.05, 0.05),
  q: (u, v) => (v > 0.2 && v < 0.6 && Math.abs(u - 0.5) < 0.34 - (v - 0.2) * 0.3 && ((u * 8) % 1 < 0.62 || v > 0.4)) || (v > 0.55 && v < 0.88 && Math.abs(u - 0.5) < 0.24),
  k: (u, v) => (v > 0.05 && v < 0.3 && Math.abs(u - 0.5) < 0.04) || (v > 0.12 && v < 0.18 && Math.abs(u - 0.5) < 0.13) || elipse(u, v, 0.5, 0.45, 0.3, 0.17) || (v > 0.55 && v < 0.88 && Math.abs(u - 0.5) < 0.22),
};
const MARCA: Record<string, number> = { d: 0, e: 0, p: 0, r: 1, n: 2, b: 3, q: 4, k: 5 };
interface Cena { brancas: boolean; realce?: number[]; bolinhas?: number[]; erguida?: number }
const LETRA = ".PNBRQK", nomes = (p: Posicao) => [...p.casas].map((v) => (v === 0 ? "." : v > 0 ? LETRA[v] : LETRA[-v].toLowerCase()));

function desenhar(t: Tema, quais: string[], c: Cena): Imagem {
  const L = t.lado, x0 = 37, y0 = 90, w = L * 8 + 74, h = L * 8 + 170, px = new Uint8Array(w * h * 4);
  const grao = (x: number, y: number) => ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000) / 1000 - 0.5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const bx = x - x0, by = y - y0; let cor: Cor = [38, 36, 34];
    if (bx >= 0 && by >= 0 && bx < L * 8 && by < L * 8) {
      const col = Math.floor(bx / L), lin = Math.floor(by / L), tela = lin * 8 + col, casa = c.brancas ? tela : 63 - tela, u = (bx % L) / L, v = (by % L) / L, clara = (col + lin) % 2 === 0;
      const onda = t.textura * (Math.sin(bx / 9 + lin) * 0.4 + grao(x >> 1, y >> 1)); cor = (clara ? t.clara : t.escura).map((k) => k + onda) as Cor;
      if (t.moldura && (u < 0.045 || v < 0.045 || u > 0.955 || v > 0.955)) cor = cor.map((k) => k - 22) as Cor;
      if (c.realce?.includes(casa)) cor = cor.map((k, i) => k * 0.55 + [246, 214, 70][i] * 0.45) as Cor;
      if (c.bolinhas?.includes(casa) && elipse(u, v, 0.5, 0.5, 0.16, 0.16)) cor = cor.map((k) => k * 0.8) as Cor;
      const q = quais[casa];
      if (q !== ".") {
        const f = FORMA[q.toLowerCase()], sobe = c.erguida === casa ? 0.09 : 0, dv = v + sobe, dentro = f(u, dv), perto = dentro || [[0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]].some(([a, b]) => f(u + a, dv + b));
        const tinta = q < "a" ? t.branca : t.preta;
        if (dentro) {
          const luz = 14 - dv * 34, k = MARCA[q.toLowerCase()];
          // Boneco: rosto, cinto e roupa de cor própria, como nos temas de personagem.
          const roupa: Cor = t.figura === "boneco" && dv > 0.52 && dv < 0.66 ? [18 * (k % 3) - 24, 14 * (k % 2) - 20, -18] : [0, 0, 0];
          cor = tinta.map((x, i) => x + luz + roupa[i]) as Cor;
          if (q.toLowerCase() === "e" && elipse(u, dv, 0.5, 0.5, 0.14, 0.1)) cor = tinta.map((x) => x * 0.6) as Cor;
          if (t.figura === "boneco" && (elipse(u, dv, 0.45, 0.38, 0.025, 0.025) || elipse(u, dv, 0.55, 0.38, 0.025, 0.025))) cor = [20, 20, 20];
        } else if (perto) cor = tinta.map((x) => x * 0.45) as Cor;
      }
    }
    const o = (y * w + x) * 4; px[o] = Math.max(0, Math.min(255, cor[2])); px[o + 1] = Math.max(0, Math.min(255, cor[1])); px[o + 2] = Math.max(0, Math.min(255, cor[0])); px[o + 3] = 255;
  }
  return { w, h, px } as Imagem;
}
const lados = (n: string[]) => n.map((x) => (x === "." ? "." : x < "a" ? "b" : "p")).join("");
const jogado = (fen: string, ...ls: string[]) => ls.reduce((p, l) => fazer(p, lances(p).find((x) => textoDoLance(x) === l)!), deFen(fen));
const ABERTURA = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6"];

describe.each(Object.entries(TEMAS))("xadrez no tema %s", (_nome, t) => {
  beforeEach(esquecerTemas);
  const ler = (p: Posicao, c: Cena) => { const im = desenhar(t, nomes(p), c), g = acharXadrezado(im)!; expect(g).toBeTruthy(); expect([g.x, g.y].map(Math.round).map((k, i) => Math.abs(k - [37, 90][i]) < t.lado * 0.12)).toEqual([true, true]); return new Pecas(im, g); };

  it.each([true, false])("lê o começo e a abertura (brancas embaixo: %s)", (brancas) => {
    for (const n of [0, 2, 4, 6]) {
      const p = jogado(INICIO, ...ABERTURA.slice(0, n)), k = ler(p, { brancas, realce: n ? [28, 12] : [] });
      expect(k.valida).toBe(true); expect(k.brancas).toBe(brancas); expect(k.nomes()?.join("")).toBe(nomes(p).join(""));
    }
  });
  it("vê quem está em cada casa no meio da partida, com realce, bolinha e peça erguida", () => {
    const p = deFen("r2q1rk1/1b2bppp/p1n1pn2/1p6/3P4/1BN2N2/PP3PPP/R1BQR1K1 w - - 0 1"), k = ler(p, { brancas: true, realce: [33, 41], bolinhas: [17, 19, 24, 34], erguida: 45 });
    expect(k.valida).toBe(true); expect(k.casas.join("")).toBe(lados(nomes(p)));
  });
  it("tema já visto: entende uma partida pega no meio", () => {
    expect(ler(deFen(INICIO), { brancas: true }).nomes()).toBeTruthy();
    const p = deFen("r2q1rk1/1b2bppp/p1n1pn2/1p6/3P4/1BN2N2/PP3PPP/R1BQR1K1 w - - 0 1");
    expect(ler(p, { brancas: true }).nomes()?.join("")).toBe(nomes(p).join(""));
  });
  it("tema novo no meio da partida: não inventa, e aceita os nomes que a IA der", () => {
    const p = deFen("r2q1rk1/1b2bppp/p1n1pn2/1p6/3P4/1BN2N2/PP3PPP/R1BQR1K1 w - - 0 1"), k = ler(p, { brancas: false }), certo = nomes(p);
    expect(k.nomes()).toBeNull();
    expect(k.comNomes((i) => certo[63 - i].toUpperCase())?.join("")).toBe(certo.join(""));
    expect(k.comNomes(() => "K")).toBeNull();
  });
}, 60_000);

describe("partida inteira em tema estranho", () => {
  beforeEach(esquecerTemas);
  const LANCES = Number(process.env.LANCES) || 6;
  it.concurrent.each([["bonecos em pedra", true], ["neon no escuro", false], ["gelo, tudo claro", true]] as const)("%s (brancas embaixo: %s)", async (tema, brancas) => {
    const t = TEMAS[tema], fim = new AbortController(); let p = deFen(INICIO), ultimo: number[] = [], de = -1, meus = 0, x = 11, im: Imagem | null = null;
    const sorte = () => (x = (x * 16807) % 2147483647) / 2147483647, foto = () => (im ??= desenhar(t, nomes(p), { brancas, realce: [...ultimo, ...(de >= 0 ? [de] : [])], bolinhas: de >= 0 ? lances(p).filter((l) => l.de === de && p.casas[l.para] === 0).map((l) => l.para) : [] }));
    const mover = (l: ReturnType<typeof lances>[number]) => { p = fazer(p, l); ultimo = [l.de, l.para]; de = -1; im = null; };
    const outro = () => { if (p.brancas === brancas) return; const ls = lances(p); if (!ls.length) return; mover(ls[Math.floor(sorte() * ls.length)]); };
    if (!brancas) setTimeout(outro, 500);
    const d = { pedido: "joga xadrez", conversa: [], sinal: fim.signal, pid: 0, cor: "#fff", ms: 0, narrar: async () => {}, avisar: () => {}, desenhar: () => {}, liberarPonto: async () => {}, confirmar: async () => true,
      abrirFoto: () => foto(), ver: async () => { throw new Error("não precisava da IA"); }, motor: async () => null,
      maos: { pedir: async (c: string, o: { x: number; y: number }) => {
        if (c === "foto") { const f = foto(); return { jpg: "x", w: f.w, h: f.h, mini: "" }; }
        if (c === "clicar") {
          const tela = Math.floor((o.y - 90) / t.lado) * 8 + Math.floor((o.x - 37) / t.lado), casa = brancas ? tela : 63 - tela, l = de >= 0 ? lances(p).filter((l) => l.de === de && l.para === casa).sort((a, b) => (b.promo ?? 0) - (a.promo ?? 0))[0] : undefined;
          if (l && p.brancas === brancas) { mover(l); if (++meus >= LANCES) fim.abort(); setTimeout(outro, 260); } else { de = Math.sign(p.casas[casa]) === (brancas ? 1 : -1) ? casa : -1; im = null; }
        }
        return { titulo: "Xadrez", processo: "app", textos: [], elementos: [], url: "" };
      } } };
    const r = await jogar({ ...jogoDoPedido("joga xadrez")!, facil: true }, d as unknown as OpcoesDoJogo).catch((e: { parado?: string }) => { if (!e.parado) throw e; return null; });
    if (process.env.LANCES) console.log(tema, meus, "lances", r?.texto);
    expect(meus >= LANCES || !lances(p).length, r?.texto).toBe(true);
  }, 170_000);
});

describe("xadrez: só conta o que o tabuleiro mostra", () => {
  beforeEach(esquecerTemas);
  /** `trava`: a peça não anda, como com algo na frente dela. `troca`: depois do meu lance, entra outra partida na tela. */
  const partida = async (o: { trava?: boolean; troca?: boolean }) => {
    const t = TEMAS["bonecos em pedra"], c = { p: deFen(INICIO), de: -1 }; let meus = 0, cliques = 0, area: { l: number; t: number; w: number; h: number } | null = null; const contou: string[] = [];
    const d = { pedido: "joga xadrez", conversa: [], sinal: new AbortController().signal, pid: 0, cor: "#fff", ms: 0, narrar: async (x: string) => { contou.push(x); }, avisar: () => {}, desenhar: () => {}, liberarPonto: async () => {}, liberarArea: (q: typeof area) => { area = q; }, confirmar: async () => true,
      abrirFoto: () => desenhar(t, nomes(c.p), { brancas: true }), ver: async () => { throw new Error("não precisava da IA"); }, motor: async () => null,
      maos: { pedir: async (cmd: string, q: { x: number; y: number }) => {
        if (cmd === "foto") { const f = desenhar(t, nomes(c.p), { brancas: true }); return { jpg: "x", w: f.w, h: f.h, mini: "" }; }
        if (cmd === "clicar") {
          cliques++; const casa = Math.floor((q.y - 90) / t.lado) * 8 + Math.floor((q.x - 37) / t.lado), l = lances(c.p).find((x) => x.de === c.de && x.para === casa);
          if (l && !o.trava) { c.p = fazer(c.p, l); meus++; if (o.troca) setTimeout(() => { c.p = deFen("r2q1rk1/1b2bppp/p1n1pn2/1p6/3P4/1BN2N2/PP3PPP/R1BQR1K1 w - - 0 1"); }, 900); } else c.de = casa;
        }
        return { titulo: "Xadrez", processo: "app", textos: [], elementos: [], url: "" };
      } } };
    const r = await jogar({ ...jogoDoPedido("joga xadrez")!, facil: true }, d as unknown as OpcoesDoJogo);
    return { r, meus, cliques, contou, area: area as { l: number; t: number; w: number; h: number } | null, lado: t.lado };
  };
  it.concurrent("lance que não entrou: não anuncia, e diz o que houve", async () => {
    const x = await partida({ trava: true });
    expect(x.r).toMatchObject({ fim: "erro", texto: expect.stringContaining("não entrou no tabuleiro") }); expect(x.contou).toEqual([]);
  }, 60_000);
  it.concurrent("outra partida no lugar da nossa: não joga nem narra, e avisa", async () => {
    const x = await partida({ troca: true });
    expect(x.r).toMatchObject({ fim: "parado", texto: expect.stringContaining("não é mais o da nossa partida") }); expect(x.contou).toHaveLength(1); expect(x.cliques).toBe(2);
    expect(x.area!.w).toBeGreaterThan(x.lado * 7.5); // e pediu para a cápsula sair de cima do tabuleiro inteiro
  }, 60_000);
});

describe("damas em qualquer tema", () => {
  const COMECO: Damas = Array.from({ length: 64 }, (_, i) => (((i >> 3) + i) % 2 ? (i < 24 ? -1 : i > 39 ? 1 : 0) : 0));
  /** As minhas são sempre as de baixo; `clara`: as minhas são as claras. */
  const desenho = (b: Damas, clara: boolean) => b.map((x) => { if (!x) return "."; const l = Math.abs(x) === 2 ? "e" : "d"; return x > 0 === clara ? l.toUpperCase() : l; });
  it.each(Object.keys(TEMAS).flatMap((n) => [[n, true], [n, false]] as const))("%s (as minhas são as claras: %s)", (n, clara) => {
    const meio: Damas = COMECO.map((x, i) => (i === 24 || i === 33 ? (i === 24 ? -1 : 1) : [1, 17, 40, 42, 56].includes(i) ? 0 : i === 62 ? 2 : x));
    for (const b of [COMECO, meio]) {
      const im = desenhar(TEMAS[n], desenho(b, clara), { brancas: true, realce: [24, 33] }), g = acharXadrezado(im)!, k = new Pecas(im, g, aprenderFundo(im, g, true));
      expect(k.valida).toBe(true); expect(k.casas.map((x) => (x === "." ? 0 : (x === "b") === clara ? 1 : -1))).toEqual(b.map(Math.sign));
    }
  });
  it.concurrent.each([["bonecos em pedra", false, 260], ["neon no escuro", true, 260], ["madeira", true, 0]] as const)("joga em %s (minhas claras: %s, o outro responde em %s ms)", async (n, clara, demora) => {
    const t = TEMAS[n], fim = new AbortController(), LANCES = Number(process.env.LANCES) || 6; let b = COMECO, sel: number[] = [], meus = 0, minhaVez = true, x = 5, ultimo: number[] = [], im: Imagem | null = null;
    const foto = () => (im ??= desenhar(t, desenho(b, clara), { brancas: true, realce: [...ultimo, ...sel.slice(0, 1)] })), sorte = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const mover = (l: ReturnType<typeof lancesDeDamas>[number]) => { b = fazerDamas(b, l); ultimo = [l.caminho[0], l.caminho.at(-1)!]; sel = []; im = null; };
    const outro = () => { const ls = lancesDeDamas(b, -1); if (ls.length) mover(ls[Math.floor(sorte() * ls.length)]); minhaVez = true; };
    const d = { pedido: "joga damas", conversa: [], sinal: fim.signal, pid: 0, cor: "#fff", ms: 0, narrar: async () => {}, avisar: () => {}, desenhar: () => {}, liberarPonto: async () => {}, confirmar: async () => true,
      abrirFoto: () => foto(), ver: async () => { throw new Error("não precisava da IA"); }, motor: async () => null,
      maos: { pedir: async (c: string, o: { x: number; y: number }) => {
        if (c === "foto") { const f = foto(); return { jpg: "x", w: f.w, h: f.h, mini: "" }; }
        if (c === "clicar" && minhaVez) {
          sel = [...sel, Math.floor((o.y - 90) / t.lado) * 8 + Math.floor((o.x - 37) / t.lado)]; im = null; const ls = lancesDeDamas(b, 1).filter((l) => sel.every((k, i) => l.caminho[i] === k));
          if (!ls.length) sel = sel.slice(-1); else if (ls[0].caminho.length === sel.length) { mover(ls[0]); minhaVez = false; if (++meus >= LANCES) fim.abort(); setTimeout(outro, demora); }
        }
        return { titulo: "Damas", processo: "app", textos: [], elementos: [], url: "" };
      } } };
    const r = await jogar({ ...jogoDoPedido("joga damas")!, facil: true }, d as unknown as OpcoesDoJogo).catch((e: { parado?: string }) => { if (!e.parado) throw e; return null; });
    if (process.env.LANCES) console.log("damas", n, meus, "lances", r?.texto);
    expect(meus >= LANCES || !lancesDeDamas(b, -1).length || !lancesDeDamas(b, 1).length, r?.texto).toBe(true);
  }, 120_000);
}, 60_000);
