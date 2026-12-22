import { describe, expect, it } from "vitest";

describe("a busca escrita com a conversa (22/12)", async () => {
  const { lerConsulta } = await import("../src/services/pesquisa");
  const { soQuerSaber } = await import("../src/services/agente");
  const { acertarNomes } = await import("../src/services/stt");
  const { pedeAtualidade } = await import("../src/services/atualidade");

  it("limpa a busca do modelo e recusa o que não serve", () => {
    expect(lerConsulta('Busca: "idade mínima conta de desenvolvedor"')).toBe("idade mínima conta de desenvolvedor");
    expect(lerConsulta("")).toBeNull();
    expect(lerConsulta("x".repeat(200))).toBeNull();
  });

  it("só pergunta → a conversa responde; pedido de ação segue no agente", () => {
    expect(soQuerSaber("quanto tá o dólar hoje?")).toBe(true);
    expect(soQuerSaber("então pesquisa sobre ele, ué")).toBe(true);
    for (const t of ["pesquisa o preço e manda no meu celular", "vê a data da prova e cria um lembrete", "pesquisa e abre o site"]) expect(soQuerSaber(t), t).toBe(false);
  });

  it("Claude, não Cloud; Google Cloud continua", () => {
    expect(acertarNomes("o Cloud Opus 5.6 e o cloud code")).toBe("o Claude Opus 5.6 e o Claude code");
    expect(acertarNomes("abre o Google Cloud")).toBe("abre o Google Cloud");
  });

  it("dinheiro e regra de loja pesquisam; \"não entendi\" não pesquisa de novo", () => {
    expect(pedeAtualidade("quanto gera de dinheiro esses anúncios?")).toBe(true);
    expect(pedeAtualidade("qual a idade mínima para publicar um jogo na Play Store?")).toBe(true);
    expect(pedeAtualidade("Não entendi nada.", "quanto gera de dinheiro esses anúncios?")).toBe(false);
    expect(pedeAtualidade("me conta uma piada")).toBe(false);
  });
});
