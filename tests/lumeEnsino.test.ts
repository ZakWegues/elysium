import { describe, expect, it } from "vitest";
import { acharEnsinada, descreverPasso, juntarEventos, limparEnsinadas, parecidoCom, pediuParaEnsinar, pediuSoMostrar, type Ensinada, type Evento } from "../src/services/lume/ensino";
import { corDoTermo } from "../src/services/lume/jogos/jogar";
import { acharQuadriculado, acharXadrezado, agrupar, assinatura, type Imagem } from "../src/services/lume/jogos/grade";
import { dicaDeJogo, jogoDoPedido, naoPodeJogar } from "../src/services/lume/jogos/pedido";
import { ehTarefaDoLume } from "../src/services/lume/ponte";

const clique = (nome: string, em: number, x: Partial<Evento> = {}): Evento => ({ que: "clique", nome, em, x: 10, y: 10, botao: "esquerdo", processo: "chrome", ...x });

describe("ensinar", () => {
  it("junta clique duplo, programa do menu, da barra e da Área de Trabalho", () => {
    const p = juntarEventos([
      clique("Iniciar", 0, { barra: true }), { que: "texto", valor: "bloco de notas", em: 900, processo: "SearchHost" }, { que: "tecla", tecla: "enter", em: 1000, processo: "SearchHost" },
      clique("Google Chrome - 2 janelas em execução", 3000, { barra: true }), clique("Trabalhos", 5000, { area: true, processo: "explorer" }), clique("Trabalhos", 5200, { area: true, processo: "explorer" }),
      clique("linha 3", 8000), clique("linha 3", 8200), clique("linha 3", 12000, { botao: "direito" }),
    ]);
    expect(p.map(descreverPasso)).toEqual(["Abrir bloco de notas", "Abrir Google Chrome", "Abrir Trabalhos", 'Dois cliques em "linha 3"', 'Botão direito em "linha 3"']);
  });
  it("senha vira apelido e o dado da ficha não fica escrito", () => {
    const p = juntarEventos([{ que: "senha", nome: "Senha", em: 1 }, { que: "texto", nome: "Nome", valor: "Beto Exemplo", em: 2 }, { que: "texto", nome: "Turma", valor: "2B", em: 3 }], { nome: "beto exemplo", serie: "2B" });
    expect(p.map((x) => x.texto)).toEqual(["{{senha}}", "{{nome}}", "2B"]);
  });
  it("limpa o que vem do disco", () => {
    expect(limparEnsinadas([{ id: "a", nome: "x", passos: [{ acao: "formatar", alvo: "C" }] }, { id: "b", nome: "ok", passos: [{ acao: "clicar", alvo: "A" }], em: 1 }, null, { id: "b", nome: "outra", passos: [{ acao: "clicar", alvo: "A" }] }])).toHaveLength(1);
    expect(limparEnsinadas("nada")).toEqual([]);
  });
  const t = (nome: string): Ensinada => ({ id: nome, nome, em: 0, passos: [{ acao: "clicar", alvo: "A" }] });
  it("acha pelo nome, sem confundir com pedido comum", () => {
    const l = [t("Entregar a tarefa"), t("Nota"), t("Abrir a aula de banco de dados")];
    expect(acharEnsinada("repete entregar a tarefa", l)?.nome).toBe("Entregar a tarefa");
    expect(acharEnsinada("Lume, faz de novo a tarefa entregar a tarefa por favor", l)?.nome).toBe("Entregar a tarefa");
    expect(acharEnsinada("abrir a aula de banco de dados", l)?.nome).toBe("Abrir a aula de banco de dados");
    expect(acharEnsinada("nota", l)?.nome).toBe("Nota");
    for (const p of ["abre a nota fiscal", "faz uma nota nova", "como eu entrego a tarefa amanhã?", ""]) expect(acharEnsinada(p, l)).toBeNull();
  });
  it("entende quando ele quer ensinar", () => {
    expect(pediuParaEnsinar("aprende a abrir a aula de PRW")).toEqual({ nome: "Abrir a aula de PRW" });
    expect(pediuParaEnsinar("Lume, vou te ensinar a exportar o relatório.")).toEqual({ nome: "Exportar o relatório" });
    expect(pediuParaEnsinar("aprende comigo")).toEqual({ nome: "" });
    for (const p of ["me ensina a resolver equação", "quero aprender inglês", "abre o bloco de notas"]) expect(pediuParaEnsinar(p)).toBeNull();
  });
  it("botão com outro nome: só o único parecido", () => {
    const l = [{ nome: "Exportar" }, { nome: "Novembro" }];
    expect(parecidoCom("Exportação", l)?.nome).toBe("Exportar");
    expect(parecidoCom("Enviar para o contador", l)).toBeNull();
    expect(parecidoCom("Exportação", [...l, { nome: "Exportar tudo" }])).toBeNull();
  });
});

describe("só mostrar", () => {
  it("é para apontar na tela, não para explicar", () => {
    for (const p of ["me mostra como exporta aqui", "só mostra, sem clicar", "me guia pra mudar o fundo da tela", "me ensina a ativar o modo escuro do Windows"]) { expect(pediuSoMostrar(p), p).toBe(true); expect(ehTarefaDoLume(p), p).toBe(true); }
    for (const p of ["me mostra as fotos", "como funciona um motor?", "me ensina a resolver equação", "me mostra como foi meu treino"]) expect(pediuSoMostrar(p), p).toBe(false);
  });
});

describe("pedido de jogo", () => {
  it("jogo sem regra própria vira tentativa; jogar fora não é jogo", () => {
    expect(dicaDeJogo("joga paciência")).toMatch(/monte/);
    expect(dicaDeJogo("joga esse jogo pra mim")).toMatch(/lance por vez/);
    for (const p of ["joga xadrez", "joga fora esse arquivo", "abre a calculadora"]) expect(dicaDeJogo(p), p).toBe("");
  });
  it("acha o jogo e recusa ranqueada e dinheiro", () => {
    expect(jogoDoPedido("joga xadrez contra o computador")?.jogo).toBe("xadrez");
    expect(jogoDoPedido("resolve o sudoku")?.jogo).toBe("sudoku");
    expect(jogoDoPedido("quem inventou o xadrez?")).toBeNull();
    expect(naoPodeJogar("xadrez", { titulo: "Play Chess Online", processo: "chrome", elementos: [] } as never, "https://www.chess.com/play/online")).not.toBe("");
    expect(naoPodeJogar("xadrez", { titulo: "Jogar", processo: "chrome", elementos: [] } as never, "https://lichess.org/")).toBe("");
  });
});

/** Um tabuleiro pintado num quadro de cor lisa. */
function quadro(w: number, h: number, pinta: (x: number, y: number) => [number, number, number]): Imagem {
  const px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([...pinta(x, y), 255], (y * w + x) * 4);
  return { px, w, h } as unknown as Imagem;
}
describe("grade na tela", () => {
  it("acha o tabuleiro xadrezado", () => {
    const g = acharXadrezado(quadro(800, 600, (x, y) => (x < 100 || y < 60 || x >= 500 || y >= 460 ? [30, 30, 30] : ((x - 100) / 50 + ((y - 60) / 50 | 0) & 1) ? [99, 136, 181] : [181, 217, 240])));
    expect(g).not.toBeNull();
    for (const [a, b] of [[g!.x, 100], [g!.y, 60], [g!.w, 400], [g!.h, 400]]) expect(Math.abs(a - b)).toBeLessThan(4);
  });
  it("acha o quadriculado e deixa a moldura de fora", () => {
    const im = quadro(800, 600, (x, y) => { const cx = x - 300, cy = y - 200; if (cx < 0 || cy < -40 || cx >= 216 || cy >= 216) return [25, 25, 25]; if (cy < 0) return [90, 90, 90]; return cx % 24 < 3 || cy % 24 < 3 ? [190, 190, 190] : cx % 24 > 20 || cy % 24 > 20 ? [50, 50, 50] : [110, 110, 110]; });
    const g = acharQuadriculado(im); expect([g?.col, g?.lin]).toEqual([9, 9]);
    expect(new Set(agrupar(Array.from({ length: 81 }, (_, i) => assinatura(im, g!, i, true)), 7, true)).size).toBeLessThan(3);
  });
  it("tela sem tabuleiro não vira tabuleiro", () => { expect(acharXadrezado(quadro(400, 300, () => [40, 40, 40]))).toBeNull(); expect(acharQuadriculado(quadro(400, 300, () => [40, 40, 40]))).toBeNull(); });
  it("lê as cores do Termo", () => { // em BGR
    expect(corDoTermo([148, 163, 58])).toBe("certa"); expect(corDoTermo([105, 173, 211])).toBe("lugar"); expect(corDoTermo([44, 42, 49])).toBe("nao");
  });
});
