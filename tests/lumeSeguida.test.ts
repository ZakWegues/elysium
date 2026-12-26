import { describe, expect, it } from "vitest";
import { dividir } from "../src/services/lume/partes";
import { guardar, seguir, SEM_MEMORIA, type Memoria } from "../src/services/lume/seguida";

const depois = (...pedidos: string[]): Memoria => pedidos.reduce((m, p) => guardar(m, dividir(p).partes, 0), SEM_MEMORIA);
const s = (agora: string, ...antes: string[]) => seguir(agora, depois(...antes), [], 1000);

describe("pedido que depende do anterior", () => {
  it.each([
    ["agora fecha ele", "abre o discord", "fecha o discord"],
    ["fecha ela", "abre o paint e a calculadora", "fecha o calculadora"],
    ["minimiza os dois", "abre o discord e o spotify", "minimiza o discord e minimiza o spotify"],
    ["fecha eles agora", "abre o discord, o spotify e o steam", "fecha o discord e fecha o spotify e fecha o steam"],
    ["e o spotify também", "abre o discord", "abre o spotify"],
    ["agora o steam", "abre o discord", "abre o steam"],
    ["e o steam", "minimiza o discord e o spotify", "minimiza o steam"],
    ["faz o mesmo com o chrome", "abre o discord e deixa o discord na esquerda", "abre o chrome e deixa o chrome na esquerda"],
    ["faz a mesma coisa com o discord e o steam", "minimiza o spotify", "minimiza o discord e minimiza o steam"],
    ["desfaz", "abre o discord e o spotify", "fecha o spotify e fecha o discord"],
    ["volta como tava", "minimiza o chrome", "abre o chrome"],
    ["minimiza os dois", "abre a pasta documentos e a pasta imagens", "minimiza a pasta documentos e minimiza a pasta imagens"],
    ["fecha ele", "abre o youtube", "fecha o youtube"],
    ["fecha ele", "pesquisa gatos no youtube", "fecha o youtube"],
    ["naquela pasta cria outra chamada Física", "cria uma pasta chamada escola", "cria uma pasta chamada Física na pasta escola"],
    ["renomeia ela pra Faculdade", "cria uma pasta chamada escola", "renomeia a pasta escola pra Faculdade"],
    ["manda isso pro paint", "tira um print", "abre o paint e cola"],
    ["cola no word", "seleciona tudo e copia", "abre o word e cola"],
    ["abre o segundo", "pesquisa gatos no youtube", "clica no segundo vídeo dos resultados"],
    ["abre o terceiro", "pesquisa tênis na amazon", "clica no terceiro link dos resultados"],
    ["o mesmo na shopee", "pesquisa tênis na amazon", "pesquisa tênis no shopee"],
    ["agora no celular", "abre o whatsapp", "abre o whatsapp no celular"],
    ["desliga", "liga a lanterna", "desliga a lanterna"],
    ["pesquisa Lofi", "abre o youtube", "pesquisa Lofi no youtube"],
  ])("%s, depois de: %s", (agora, antes, pedido) => { expect(s(agora, antes)).toEqual({ pedido }); });

  it("os dois são os dois últimos assuntos, mesmo pedidos um de cada vez", () => {
    const antes = ["abre o paint", "abre o calculadora"];
    expect(s("minimiza os dois", ...antes)).toEqual({ pedido: "minimiza o paint e minimiza o calculadora" });
    expect(s("abre ele de novo", ...antes, "minimiza o paint e minimiza o calculadora")).toEqual({ pedido: "abre o calculadora" });
    expect(s("volta pro outro", ...antes)).toEqual({ pedido: "abre o paint" });
    expect(s("abre de novo", ...antes, "fecha o paint e fecha o calculadora", "quanto é 15% de 240")).toEqual({ pedido: "abre o paint e abre o calculadora" });
  });
  it("sem saber de quem se fala, pergunta com as opções; o que não tem volta, diz", () => {
    expect(s("fecha os três", "abre o discord")).toEqual({ duvida: "Fechar qual?", verbo: "fecha", opcoes: ["discord"] });
    expect(s("fecha ele")).toEqual({ duvida: "Fechar qual?", verbo: "fecha", opcoes: [] });
    expect(s("abre ele", "manda oi pra ana")).toMatchObject({ duvida: "Abrir qual?" });
    expect(s("desfaz", "cria uma pasta chamada escola")).toMatchObject({ falta: expect.stringContaining("não sei desfazer") });
  });
  it("depois de 5 minutos já não vale", () => { expect(seguir("fecha ele", depois("abre o discord"), [], 300_001)).toMatchObject({ opcoes: [] }); });
  it.each([
    ["e o tempo?", "abre o discord"], ["fecha isso", "abre o discord"], ["desfaz", "escreve oi no bloco de notas"], ["desfaz", "abre o word e escreve oi"],
    ["abre o youtube", "abre o discord"], ["apaga ela", "abre o discord"], ["e a ana também", "manda oi pro pedro"], ["pesquisa o que é fotossíntese", "abre o youtube"], ["abre o segundo", "abre o discord"],
  ])("não adivinha: %s, depois de: %s", (agora, antes) => { expect(s(agora, antes)).toBeNull(); });
});
