import { describe, expect, it, vi } from "vitest";
import { JOGOS_DO_LUME, pedidoParaOLume, resultado, somarPartida } from "../src/services/biblioteca/comLume";
import { dicaDeJogo, jogoDoPedido, naoPodeJogar, podeValerDinheiro, querSolo } from "../src/services/lume/jogos/pedido";
import { dividir } from "../src/services/lume/partes";

describe("jogar com o Lume pela aba Jogos", () => {
  it("o pedido escrito é entendido por ele: o jogo, a aula e a força", () => {
    for (const j of JOGOS_DO_LUME.filter((x) => x !== "paciencia")) {
      expect(jogoDoPedido(pedidoParaOLume(j)), j).toMatchObject({ jogo: j, ensinar: false, facil: false, vezes: 1 });
      expect(jogoDoPedido(pedidoParaOLume(j, { ensinar: true })), j).toMatchObject({ jogo: j, ensinar: true });
    }
    expect(jogoDoPedido(pedidoParaOLume("xadrez", { facil: true }))).toMatchObject({ jogo: "xadrez", facil: true });
    expect(querSolo(pedidoParaOLume("xadrez"))).toBe(true);
    expect(dicaDeJogo(pedidoParaOLume("paciencia"))).toContain("paciência");
  });
  it("o pedido é uma coisa só: acabada a partida, não sobra nada para fazer", () => {
    for (const j of JOGOS_DO_LUME) for (const o of [{}, { facil: true }, { ensinar: true }]) expect(dividir(pedidoParaOLume(j, o)), j).toMatchObject({ partes: [expect.any(String)], restricao: "" });
  });
  it("mesa a dinheiro: recusada quando mostra o valor, perguntada quando não mostra", () => {
    const mesa = (titulo: string) => ({ titulo, processo: "PokerStars", textos: [], elementos: [] });
    expect(naoPodeJogar("poker", mesa("NL Hold'em $0.01/$0.02"), "")).toContain("dinheiro de verdade");
    for (const o of [{}, { ensinar: true }]) expect(podeValerDinheiro(mesa("NL Hold'em"), "", pedidoParaOLume("poker", o))).toBe(true);
  });
  it("lê a frase final de cada jogo", () => {
    for (const [j, t] of [["xadrez", "Xeque-mate, ganhei em 31 lances."], ["damas", "Ganhei em 20 lances."], ["termo", "Acertei: NOITE, em 4 tentativas."], ["minado", "Campo limpo."], ["sudoku", "Sudoku completo: 51 casas preenchidas."]] as const) expect(resultado(j, t), t).toBe("ganhou");
    for (const [j, t] of [["xadrez", "Levei xeque-mate. Boa partida do outro lado."], ["damas", "Fiquei sem lance: perdi essa."], ["termo", "Não acertei desta vez."], ["minado", "Explodiu: era um chute. Usei 1 chute nesta partida."]] as const) expect(resultado(j, t), t).toBe("perdeu");
    expect(resultado("xadrez", "Empate.")).toBe(null);
    expect(resultado("sudoku", "Esse sudoku já está completo.")).toBe(null);
  });
  it("soma só o que acabou, e guarda a maior peça do 2048", () => {
    expect(somarPartida(undefined, "xadrez", { fim: "parado", texto: "Parei." }, 1)).toBeUndefined();
    const um = somarPartida(undefined, "2048", { fim: "feito", texto: "Acabaram os movimentos. Cheguei no 1024." }, 1);
    expect(um).toMatchObject({ partidas: 1, vitorias: 0, recorde: 1024 });
    expect(somarPartida(um, "2048", { fim: "feito", texto: "Parei no 512." }, 2)).toMatchObject({ partidas: 2, recorde: 1024, ultima: { em: 2, texto: "Parei no 512." } });
  });
  it("o que não foi partida não entra no placar, e o Termo do dia conta uma vez só", () => {
    const conta = (j: (typeof JOGOS_DO_LUME)[number], texto: string, p = undefined as ReturnType<typeof somarPartida>, em = 1) => somarPartida(p, j, { fim: "feito", texto }, em)?.partidas;
    for (const [j, t] of [["poker", "Não vi uma mão para jogar nesta mesa."], ["sudoku", "Esse sudoku já está completo."], ["xadrez", "Xeque-mate, ganhei em 0 lances."], ["damas", "Certo, anotei e continuo."],
      ["paciencia", "Não consegui abrir. Esse jogo eu não treinei: foi uma tentativa."]] as const) expect(conta(j, t), t).toBeUndefined();
    expect(conta("xadrez", "Xeque-mate, ganhei em 10 lances.")).toBe(1);
    const dia = new Date(2026, 11, 25, 9).getTime(), t = "Acertei: NOITE, em 4 tentativas.", um = somarPartida(undefined, "termo", { fim: "feito", texto: t }, dia);
    expect(conta("termo", t, um, dia + 3_600_000)).toBe(1);
    expect(conta("termo", "Acertei: PRAIA, em 3 tentativas.", um, dia + 86_400_000)).toBe(2);
  });
  it("de ponta a ponta: manda o pedido, anota o placar; ocupado, recusa; aula não conta", async () => {
    vi.resetModules();
    const { definirLume } = await import("../src/services/lume/ponte"), { jogarComLume, placaresDoLume } = await import("../src/services/biblioteca/comLume");
    let trabalhando = false;
    const usar = vi.fn(async () => ({ fim: "feito" as const, texto: "Ganhei em 9 lances." }));
    definirLume({ usar, estado: () => ({ trabalhando, pedido: "do jeito dele" }) } as never);
    // A aba reconhece a partida que pediu pelo texto que o Lume guardou, já enxuto.
    expect(jogarComLume("damas", { facil: true })).toEqual({ pedido: "do jeito dele" });
    await vi.waitFor(() => expect(placaresDoLume().damas).toMatchObject({ partidas: 1, vitorias: 1 }));
    expect(usar).toHaveBeenCalledWith(pedidoParaOLume("damas", { facil: true }), true);
    jogarComLume("damas", { ensinar: true });
    await new Promise((r) => setTimeout(r, 5));
    expect(placaresDoLume().damas?.partidas).toBe(1);
    trabalhando = true;
    expect(() => jogarComLume("xadrez", {})).toThrow("no meio de outra coisa");
    expect(usar).toHaveBeenCalledTimes(2);
  });
});
