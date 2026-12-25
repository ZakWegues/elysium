import { describe, expect, it } from "vitest";
import { seguirDoAnterior as s } from "../src/services/lume/seguida";

describe("pedido que depende do anterior", () => {
  it.each([
    ["agora fecha ele", "abre o discord", "fecha o discord"],
    ["fecha ela", "abre o paint e a calculadora", "fecha o calculadora"],
    ["minimiza os dois", "abre o discord e o spotify", "minimiza o discord e minimiza o spotify"],
    ["fecha eles agora", "abre o discord, o spotify e o steam", "fecha o discord e fecha o spotify e fecha o steam"],
    ["e o spotify também", "abre o discord", "abre o spotify"],
    ["e o steam", "minimiza o discord e o spotify", "minimiza o steam"],
    ["faz o mesmo com o chrome", "abre o discord e deixa o discord na esquerda", "abre o chrome e deixa o chrome na esquerda"],
    ["faz a mesma coisa com o discord e o steam", "minimiza o spotify", "minimiza o discord e minimiza o steam"],
    ["desfaz", "abre o discord e o spotify", "fecha o spotify e fecha o discord"],
    ["volta como tava", "minimiza o chrome", "abre o chrome"],
  ])("%s, depois de: %s", (agora, antes, r) => { expect(s(agora, antes)).toBe(r); });

  it.each([
    ["e o tempo?", "abre o discord"], ["fecha isso", "abre o discord"], ["desfaz", "escreve oi no bloco de notas"], ["desfaz", "abre o word e escreve oi"], ["fecha os três", "abre o discord"],
    ["abre o youtube", "abre o discord"], ["fecha ele", "manda oi pra ana"], ["apaga ela", "abre o discord"], ["e a ana também", "manda oi pro pedro"],
  ])("não adivinha: %s, depois de: %s", (agora, antes) => { expect(s(agora, antes)).toBeNull(); });
});
