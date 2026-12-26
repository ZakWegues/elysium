import { describe, expect, it } from "vitest";
import { juntarPalavras, miraPeloTexto, precisaLer, somarLidos, TIPO_LIDO } from "../src/services/lume/leitura";
import type { Elemento } from "../src/services/lume/tipos";

const e = (id: number, nome: string): Elemento => ({ id, tipo: "Button", nome, x: 1, y: 1, l: 0, t: 0, w: 2, h: 2 });
describe("Lume: o texto lido na foto vira alvo", () => {
  it("vão largo separa dois botões, e o lugar vem na medida da tela", () => {
    const r = juntarPalavras({ w: 640, h: 360, linhas: [[["LOJA", 10, 10, 40, 10], ["DE", 55, 10, 15, 10], ["ITENS", 74, 10, 40, 10], ["JOGAR", 300, 10, 50, 10]], [["Q", 5, 50, 8, 8]]] }, { w: 1280, h: 720 });
    expect(r.map((x) => x.nome)).toEqual(["LOJA DE ITENS", "JOGAR"]);
    expect(r[1]).toMatchObject({ id: 2, tipo: TIPO_LIDO, l: 600, t: 20, w: 100, h: 20, x: 650, y: 30 });
  });
  it("só enche a lista quando o programa não diz o que tem, e nunca em jogo", () => {
    expect(precisaLer([], false)).toBe(true); expect(precisaLer(Array.from({ length: 9 }, (_, i) => e(i, `b${i}`)), false)).toBe(false);
    expect(precisaLer(Array.from({ length: 9 }, (_, i) => e(i, `b${i}`)), true)).toBe(false); expect(precisaLer([], true)).toBe(false);
  });
  it("mira pelo texto só quando ele está num lugar só", () => {
    const l = [e(1, "EQUIPAR"), e(2, "Thor"), e(3, "Thor"), e(4, "LOJA DE ITENS")];
    expect(miraPeloTexto('o botão "Equipar"', l)?.id).toBe(1); expect(miraPeloTexto("aba Loja de Itens", l)?.id).toBe(4);
    for (const nao of ['o quadro escrito "Thor"', "campo de busca", "ícone da loja de itens", "Loja", "o botão"]) expect(miraPeloTexto(nao, l)).toBeNull();
  });
  it("não repete o que já estava na lista e continua os números", () => {
    const r = somarLidos([e(3, "Início")], juntarPalavras({ w: 10, h: 10, linhas: [[["INICIO", 0, 0, 5, 2]], [["Sair", 0, 5, 5, 2]]] }, { w: 10, h: 10 }));
    expect(r.map((x) => [x.id, x.nome])).toEqual([[3, "Início"], [4, "Sair"]]);
  });
});
