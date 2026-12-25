import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "." }, shell: {} }));
import { dividir, emPartes, listaDasPartes, type Feita } from "../src/services/lume/partes";
import type { Fim } from "../src/services/lume/tipos";

const PROGRAMAS = ["Paint", "Spotify", "Discord", "Calculadora", "Bloco de notas", "WhatsApp", "Steam", "Word", "Google Chrome", "Obsidian"];
/** Dez pedidos do dia a dia, de 6 a 10 coisas, do jeito que se fala; e a lista que tem que sair. */
const LONGOS: [string, string[]][] = [
  ["abre o Discord, abre o Spotify, abre o Paint, minimiza tudo, cria uma pasta chamada Trabalho e abre a calculadora", ["abre o Discord", "abre o Spotify", "abre o Paint", "minimiza tudo", "cria uma pasta chamada Trabalho", "abre a calculadora"]],
  ["fecha o Steam e o Discord, abre o Word, escreve lista de compras, pesquisa preço do arroz no google, volta pro Word e escreve arroz embaixo", ["fecha o Steam", "fecha o Discord", "abre o Word", "escreve lista de compras", "pesquisa preço do arroz no google", "volta pro Word", "escreve arroz embaixo"]],
  ["abre o bloco de notas e escreve oi tudo bem, depois quanto é 12 vezes 8, depois abre o youtube, pesquisa lofi, clica no primeiro vídeo e maximiza a janela", ["abre o bloco de notas", "escreve oi tudo bem", "quanto é 12 vezes 8", "abre o youtube", "pesquisa lofi", "clica no primeiro vídeo dos resultados", "maximiza a janela"]],
  ["cria uma pasta chamada Prova, renomeia ela pra Prova de História, abre o Word, fecha o Discord, liga o bluetooth, abre as configurações de som", ["cria uma pasta chamada Prova", "renomeia ela pra Prova de História", "abre o Word", "fecha o Discord", "liga o bluetooth", "abre as configurações de som"]],
  ["mano abre o Spotify aí depois abre o Discord aí deixa os dois lado a lado aí abre o bloco de notas aí escreve treino de hoje aí minimiza o Spotify", ["abre o Spotify", "abre o Discord", "deixa os dois lado a lado", "abre o bloco de notas", "escreve treino de hoje", "minimiza o Spotify"]],
  ["primeiro abre o Paint, segundo abre a calculadora, terceiro faz 15 vezes 4, quarto escreve o resultado no bloco de notas, quinto fecha a calculadora, sexto fecha o Paint", ["abre o Paint", "abre a calculadora", "faz 15 vezes 4", "escreve o resultado no bloco de notas", "fecha a calculadora", "fecha o Paint"]],
  ["abre o github; abre o youtube; fecha o Paint; fecha o Word; abre o Obsidian; tira um print; abre o WhatsApp; abre o Steam", ["abre o github", "abre o youtube", "fecha o Paint", "fecha o Word", "abre o Obsidian", "tira um print", "abre o WhatsApp", "abre o Steam"]],
  ["abre a calculadora, faz 7 vezes 6, escreve o resultado nas notas, pesquisa receita de pão no navegador, abre o primeiro resultado, cria uma pasta chamada Pão nos arquivos, manda bom dia pra Maria, liga o modo noturno nos ajustes, liga o bluetooth e volta pras notas", ["abre a calculadora", "faz 7 vezes 6", "escreve o resultado nas notas", "pesquisa receita de pão no navegador", "abre o primeiro resultado", "cria uma pasta chamada Pão nos arquivos", "manda bom dia pra Maria", "liga o modo noturno nos ajustes", "liga o bluetooth", "volta pras notas"]],
  ["abre o Chrome e entra no github e depois abre uma aba nova e pesquisa clima amanhã e abre o Spotify e minimiza o Chrome e abre o Word", ["abre o Chrome", "entra no github", "pesquisa clima amanhã", "abre o Spotify", "minimiza o Chrome", "abre o Word"]],
  ["abre o Word, escreve sal, pimenta e alho, salva o arquivo, fecha o Word, abre o Discord, abre o Steam e depois fecha tudo", ["abre o Word", "escreve sal, pimenta e alho, salva o arquivo", "fecha o Word", "abre o Discord", "abre o Steam", "fecha tudo"]],
];

describe("pedidos longos", () => {
  it.each(LONGOS)("%s", (pedido, partes) => { expect(partes.length).toBeGreaterThan(5); expect(dividir(pedido, PROGRAMAS).partes).toEqual(partes); });

  it("a conta no meio é uma parte, e não mais um nome para abrir", () => {
    expect(dividir("abre o Paint, depois quanto é 12 vezes 8, depois fecha o Paint").partes).toEqual(["abre o Paint", "quanto é 12 vezes 8", "fecha o Paint"]);
    expect(dividir("escreve que depois quanto é importa pouco").partes).toHaveLength(1);
  });

  it("uma parte que falha não derruba as outras, e o fim diz qual foi", async () => {
    for (const [pedido, partes] of LONGOS) for (const ruim of partes.keys()) {
      const fez: string[] = [];
      const { fim, feitas } = await emPartes({ fila: [...partes], restricao: "", sinal: new AbortController().signal, fazer: async (q, _c, i): Promise<Fim> => { fez.push(q); return i === ruim ? { fim: "erro", texto: "Não achei na tela." } : { fim: "feito", texto: `Fiz ${q}.` }; } });
      expect(feitas, pedido).toHaveLength(partes.length); expect(fim.fim).toBe("feito");
      // Só fica de fora quem precisava da que falhou, e mesmo assim entra na conta.
      expect(fim.texto, `${pedido} (${partes[ruim]})`).toContain(partes[ruim]);
      expect(fez.length).toBeGreaterThanOrEqual(partes.length - 1);
    }
  });

  it("a lista diz o que já foi, o que não deu, a de agora e as que faltam", () => {
    const fila = ["abre o Paint", "abre o Photoshop", "quanto é 2 mais 2", "fecha o Paint"], f = (parte: string, fim: Fim["fim"]): Feita => ({ parte, r: { fim, texto: "x" } });
    const feitas = [f(fila[0], "feito"), f(fila[1], "erro")];
    expect(listaDasPartes(fila, feitas).map((x) => x.foi)).toEqual(["feito", "erro", "agora", "falta"]);
    expect(listaDasPartes(fila, [...feitas, f(fila[2], "feito"), f(fila[3], "feito")]).map((x) => x.foi)).toEqual(["feito", "erro", "feito", "feito"]);
    expect(listaDasPartes(fila, feitas)[2]).toEqual({ texto: "quanto é 2 mais 2", foi: "agora" });
  });
});
