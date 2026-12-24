import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp" }, safeStorage: {}, clipboard: {}, shell: {}, desktopCapturer: {}, screen: {} }));
vi.mock("../src/services/ferramentas", () => ({ executarFerramenta: vi.fn() }));
import { literalParaAqui, pedacosDaDigitacao, pedeComposicao, pediuAcaoNaTela } from "../src/services/escreverNoCursor";
import { pontoNaTela } from "../src/services/olhos";

describe("escrever onde o cursor está", () => {
  it("'escreve bom dia aqui' é o atalho literal; destino ou composição não", () => {
    expect(literalParaAqui("escreve bom dia aqui")).toBe("bom dia");
    expect(literalParaAqui("Ely, escreve bom dia")).toBe("bom dia");
    expect(literalParaAqui("digita 'oi, tudo bem?' aqui")).toBe("oi, tudo bem?");
    expect(literalParaAqui("escreve bom dia na barra de pesquisa do Chrome")).toBeNull();
    expect(literalParaAqui("escreve um prompt pedindo pra corrigir o login")).toBeNull();
    expect(literalParaAqui("escreve um poema sobre o mar")).toBeNull();
    expect(literalParaAqui("o que é um buraco negro")).toBeNull();
  });

  it("pedido de fazer vai ao Lume; pergunta fica com o guia", () => {
    for (const q of ["clica em enviar", "preenche o nome com Ana", "escolhe Brasil no país", "rola até o final da página", "seleciona a segunda opção"]) expect(pediuAcaoNaTela(q), q).toBe(true);
    for (const q of ["onde fica o botão de enviar", "como faço pra mudar a senha", "abre o spotify", "que horas são"]) expect(pediuAcaoNaTela(q), q).toBe(false);
  });

  it("digitação animada: pedaços por linha, quebra separada, no máximo ~70 passos", () => {
    expect(pedacosDaDigitacao("oi")).toEqual(["o", "i"]);
    expect(pedacosDaDigitacao("ab\r\ncd")).toEqual(["a", "b", null, "c", "d"]);
    const longo = pedacosDaDigitacao("x".repeat(700));
    expect(longo.length).toBeLessThanOrEqual(70);
    expect(longo.join("")).toBe("x".repeat(700));
  });

  it("composição usa o modelo maior", () => {
    expect(pedeComposicao("escreve um prompt pro claude code")).toBe(true);
    expect(pedeComposicao("escreve bom dia")).toBe(false);
  });

  it("olhos: 0–1000 da foto vira pixel da tela", () => {
    expect(pontoNaTela({ x: 100, y: 50, w: 1000, h: 500 }, 500, 500)).toEqual({ x: 600, y: 300 });
    expect(pontoNaTela({ x: 0, y: 0, w: 100, h: 100 }, 1200, 10)).toBeNull();
    expect(pontoNaTela({ x: 0, y: 0, w: 100, h: 100 }, "x", 10)).toBeNull();
  });
});
