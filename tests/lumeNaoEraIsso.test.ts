import { describe, expect, it } from "vitest";
import { naoEraIsso, pedidoInteiro } from "../src/services/lume/seguida";

describe("Lume: não era isso", () => {
  it("reclamação sozinha, com explicação e com outro pedido", () => {
    for (const t of ["não era isso", "Não, não é isso!", "errou", "mano, clicou errado", "tá errado", "não era esse"]) expect(naoEraIsso(t), t).toBe("");
    expect(naoEraIsso("não era esse, era o menu do Chrome")).toBe("o menu do Chrome");
    expect(naoEraIsso("não era isso, era pra abrir o histórico")).toBe("abrir o histórico");
    expect(naoEraIsso("errou, eu queria o do lado")).toBe("o do lado");
  });
  it("conversa normal não vira correção", () => {
    for (const t of ["abre o discord", "não gostei", "era isso mesmo", "errado é quem desiste", "o que deu errado ontem?", "não"]) expect(naoEraIsso(t), t).toBeNull();
  });
  it("só um pedido inteiro é feito do zero", () => {
    expect(pedidoInteiro("abrir o histórico")).toBe(true); expect(pedidoInteiro("o menu do Chrome")).toBe(false);
  });
});
