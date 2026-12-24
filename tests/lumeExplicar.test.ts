import { describe, expect, it } from "vitest";
import { campoMinado, coresDoTermo, damas, fazerDamas, jogar2048, mover2048, sudoku, velha, type Damas } from "../src/services/lume/jogos/cabecas";
import { explicar2048, explicarDamas, explicarMinado, explicarPoker, explicarTermo, explicarVelha, explicarXadrez, passosDoSudoku } from "../src/services/lume/jogos/explicar";
import { pedidosDaFicha } from "../src/services/lume/ficha";
import { jogoDaTela, jogoDoPedido } from "../src/services/lume/jogos/pedido";
import { casaDe, chaveDaPosicao, deFen, fazer, INICIO, lances, melhorLance, type Posicao } from "../src/services/lume/jogos/xadrez";

const lance = (p: Posicao, t: string) => lances(p).find((l) => l.de === casaDe(t.slice(0, 2)) && l.para === casaDe(t.slice(2, 4)))!;
const ver = process.env.VER ? console.log : () => {};

describe("o Lume explica o que joga", () => {
  it("xadrez: diz o que o outro fez, o motivo e quem está melhor", () => {
    const p = deFen(INICIO);
    expect(explicarXadrez(p, { lance: lance(p, "e2e4"), nota: 30, fundo: 10 }, null)).toBe("Ponho o peão em e4, para mandar no centro. Está equilibrado.");
    // Ele tomou meu cavalo e eu tomo de volta.
    const a = deFen("rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq - 0 1"), b = fazer(a, lance(a, "f6e4"));
    expect(explicarXadrez(b, { lance: lance(b, "c3e4"), nota: 250, fundo: 10 }, { pos: a, nota: 20 })).toBe("O outro lado tomou meu peão com o cavalo. Foi um erro. Tomo de volta com o cavalo, em e4. Estou um pouco melhor.");
  });
  it("xadrez: ameaça, plano e mate", () => {
    const p = deFen("4k3/8/2q5/8/8/8/4N3/4K3 w - - 0 1");
    expect(explicarXadrez(p, { lance: lance(p, "e2d4"), nota: 0, fundo: 8 }, null)).toContain("Agora ameaço a dama.");
    const m = deFen("6k1/5ppp/8/8/8/8/8/K3R3 w - - 0 1");
    expect(explicarXadrez(m, { lance: lance(m, "e1e8"), nota: 99_999, fundo: 3 }, null)).toBe("Torre em e8: xeque-mate.");
    const q = deFen("4k3/3p4/8/8/8/8/3Q4/4K3 w - - 0 1"), n = fazer(q, lance(q, "d2d4")), r = fazer(n, lance(n, "d7d5"));
    expect(explicarXadrez(q, { lance: lance(q, "d2d4"), nota: 900, fundo: 9, seguida: [lance(q, "d2d4"), lance(n, "d7d5"), lance(r, "d4d5")] }, null)).toContain("Se vier o peão em d5, eu tomo o peão.");
  });
  it("xadrez: nunca quebra e fica curto numa partida inteira", async () => {
    let p = deFen(INICIO), antes: { pos: Posicao; nota: number } | null = null, s = 7;
    for (let i = 0; i < 60; i++) {
      const e = await melhorLance(p, 15); if (!e) break;
      const t = explicarXadrez(p, e, antes); ver(t); expect(t).toMatch(/[.!]$/); expect(t.length).toBeLessThan(230);
      const n = fazer(p, e.lance), ls = lances(n); antes = { pos: n, nota: e.nota }; if (!ls.length) break;
      s = (s * 16807) % 2147483647; const r = ls[s % ls.length]; p = fazer(n, r); expect(chaveDaPosicao(p)).toBeTruthy();
    }
  }, 30_000);
  it("damas: captura, isca e troca", () => {
    const vazio = (): Damas => Array(64).fill(0), b = vazio(); b[56] = 1; b[49] = -1; b[35] = -1;
    expect(explicarDamas(b, damas(b, 30)!)).toContain("como 2 peças de uma vez");
    const v = vazio(); v[8 + 1] = 1; v[60] = -1;
    expect(explicarDamas(v, { caminho: [9, 0], comidas: [] })).toContain("virei dama");
    let t: Damas = Array.from({ length: 64 }, (_, i) => { const l = i >> 3; return ((l + i) & 1) === 0 ? 0 : l < 3 ? -1 : l > 4 ? 1 : 0; });
    for (let i = 0; i < 20; i++) { const l = damas(t, 15); if (!l) break; const x = explicarDamas(t, l); ver(x); expect(x).toMatch(/\.$/); t = fazerDamas(t, l).map((k) => -k).reverse(); }
  });
  it("jogo da velha: ganha, bloqueia e arma", () => {
    expect(explicarVelha(["X", "X", "", "O", "O", "", "", "", ""], 2, "X")).toContain("ganho");
    expect(explicarVelha(["O", "O", "", "X", "", "", "", "", ""], 2, "X")).toContain("Bloqueio");
    expect(explicarVelha(Array(9).fill(""), velha(Array(9).fill(""), "X"), "X")).toContain("centro");
    expect(explicarVelha(["X", "", "", "", "O", "", "", "O", "X"], 2, "X")).not.toContain("Bloqueio");
  });
  it("2048: fala da junção e do canto", () => {
    const t = [64, 64, 4, 2, 8, 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(explicar2048(t, mover2048(t, "left"))).toBe("Juntei dois 64 e fiz 128.");
    const u = [128, 32, 4, 2, 8, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0]; expect(explicar2048(u, mover2048(u, jogar2048(u)!))).toContain("no canto");
  });
  it("sudoku: a ordem cobre tudo, e cada motivo é verdade na hora", () => {
    const t = [..."530070000600195000098000060800060003400803001700020006060000280000419005000080079"].map(Number), r = sudoku(t)!, ps = passosDoSudoku(t, r);
    expect(new Set(ps.map((x) => x.casa)).size).toBe(t.filter((x) => !x).length); ver(ps.slice(0, 4));
    const b = [...t], lin = (i: number) => Math.floor(i / 9), col = (i: number) => i % 9, qua = (i: number) => Math.floor(lin(i) / 3) * 3 + Math.floor(col(i) / 3);
    for (const p of ps) {
      const cabe = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => !b.some((x, j) => x === v && (lin(j) === lin(p.casa) || col(j) === col(p.casa) || qua(j) === qua(p.casa))));
      if (p.porque.startsWith("os outros números")) expect(cabe).toEqual([r[p.casa]]); else expect(cabe).toContain(r[p.casa]);
      b[p.casa] = r[p.casa];
    }
    expect(b).toEqual(r);
  });
  it("campo minado: aponta o número que prova, ou diz o risco", () => {
    const t = [-1, -1, -1, 1, 1, -1, 0, 1, -1], r = campoMinado(t, 3); ver(r);
    for (const c of r.seguras) expect(explicarMinado(t, 3, c, r.minas, r.risco)).toMatch(r.risco ? /% de chance/ : /seguro|não cabe/);
    expect(explicarMinado([-1, -1, 1, -1], 2, 0, [1], 0)).toBe("O 1 ao lado já tem a mina dele, então aqui é seguro.");
    expect(explicarMinado(Array(9).fill(-1), 3, 4, [], 0)).toContain("meio");
  });
  it("Termo e pôquer", () => {
    expect(explicarTermo("serao", coresDoTermo("serao", "sorte"), 12)).toBe("S e R no lugar certo. E e O em outro lugar. Ainda cabem 12 palavras.");
    expect(explicarPoker({ minhas: ["As", "Ah"], mesa: ["Ad", "7c", "2s"], pote: 100, pagar: 20 }, { acao: "aumentar", chance: 0.94 })).toBe("Tenho uma trinca. Ganho umas 94 em cada 100 vezes. Mão forte: aumento para o pote crescer.");
    expect(explicarPoker({ minhas: ["7s", "2h"], mesa: [], pote: 60, pagar: 40 }, { acao: "desistir", chance: 0.31 })).toBe("Ganho umas 31 em cada 100 vezes. Pagar pede 40%, não compensa. Saio.");
  });
  it("pedido sem fala", () => {
    expect(jogoDoPedido("joga xadrez sem falar")?.quieto).toBe(true); expect(jogoDoPedido("joga xadrez")?.quieto).toBeUndefined();
  });
});

describe("o Lume entende o jogo que está na tela", () => {
  it("o nome dito, com espaço ou sem, e os parecidos com o GeoGuessr", () => {
    for (const p of ["joga open guesser", "me ajuda no OpenGuessr", "joga geo guessr", "me ajuda no worldguessr", "No GeoGuessr, localize a Coreia do Sul no mapa e clique"]) expect(jogoDoPedido(p)?.jogo).toBe("geoguessr");
    expect(jogoDoPedido("abre o OpenGuessr")).toBeNull();
  });
  it("sem o nome, vale a janela da frente", () => {
    const geo = ["OpenGuessr - Free GeoGuessr Alternative - Google Chrome", "https://openguessr.com/"] as const;
    expect(jogoDaTela("me ajuda nessa partida", ...geo)).toMatchObject({ jogo: "geoguessr", ensinar: true });
    expect(jogoDaTela("que lugar é esse?", ...geo)).toMatchObject({ jogo: "geoguessr", ensinar: true });
    expect(jogoDaTela("marca no mapa", ...geo)).toMatchObject({ jogo: "geoguessr", ensinar: false });
    expect(jogoDaTela("joga pra mim", "lichess.org", "https://lichess.org/abc")).toMatchObject({ jogo: "xadrez", ensinar: false });
    expect(jogoDaTela("abre o Word", ...geo)).toBeNull();
    expect(jogoDaTela("me ajuda nessa partida", "Notícias", "https://jornal.com/?q=geoguessr")).toBeNull();
  });
  it("o que está na ficha não se pergunta, com hífen ou não", () => {
    const f = { email: "a@b.c", telefone: "1", nome: "x", endereco: "" };
    expect(pedidosDaFicha("Qual é o seu e-mail?", f)).toEqual(["email"]);
    expect(pedidosDaFicha("Me diga seu email e telefone", f)).toEqual(["email", "telefone"]);
    expect(pedidosDaFicha("Qual o endereço?", f)).toEqual([]); expect(pedidosDaFicha("Qual dos dois botões?", f)).toEqual([]);
  });
});
