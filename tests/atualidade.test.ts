import { describe, expect, it } from "vitest";
import { blocoDaPesquisa, pedeAtualidade, perguntaParaPesquisa } from "../src/services/atualidade";

describe("20/12: pergunta sobre algo recente pesquisa antes de responder", () => {
  it("pega o que muda com o tempo, com acento (o \\b não conhece 'última')", () => {
    expect(pedeAtualidade("qual foi a última coisa lançada no espaço?")).toBe(true);
    expect(pedeAtualidade("compare todos os modelos da antropic e open ai, o mais recente do sonnet, opus, fable")).toBe(true);
    expect(pedeAtualidade("quem ganhou o jogo ontem")).toBe(true);
    expect(pedeAtualidade("o que saiu de novo em 2026")).toBe(true);
    expect(pedeAtualidade("esse jogo ainda existe?")).toBe(true);
  });
  it("conversa comum não pesquisa", () => {
    expect(pedeAtualidade("me conta uma piada")).toBe(false);
    expect(pedeAtualidade("quanto é 15% de 200")).toBe(false);
    expect(pedeAtualidade("qual a capital da França")).toBe(false);
    expect(pedeAtualidade("atualiza o app pra mim")).toBe(false);
  });
  it("a continuação ('não, tô falando do…') segue a pergunta anterior", () => {
    const antes = "qual foi a última coisa lançada no espaço?";
    expect(pedeAtualidade("não, tô falando de foguete", antes)).toBe(true);
    expect(pedeAtualidade("não, tô falando de foguete", "me conta uma piada")).toBe(false);
    expect(pedeAtualidade("valeu", antes)).toBe(false);
    expect(perguntaParaPesquisa("não, tô falando de foguete", antes)).toBe(`${antes}\n(Complemento: não, tô falando de foguete)`);
    expect(perguntaParaPesquisa("o que lançou ontem", antes)).toBe("o que lançou ontem");
  });
  it("o bloco do prompt: o achado, ou o aviso de que não deu para pesquisar", () => {
    expect(blocoDaPesquisa("Opus 5.5 é o mais novo")).toContain("[PESQUISA DE AGORA NA WEB");
    expect(blocoDaPesquisa(null)).toContain("nunca diga que algo não existe");
  });
});
