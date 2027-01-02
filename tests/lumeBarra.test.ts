import { describe, expect, it } from "vitest";
import { lerPassos, numeroDaBarra } from "../src/services/lume/regras";

const barra = (id: number, nome: string, valor: string) => ({ id, tipo: "Slider", nome, valor, estado: "", foco: false, senha: false, x: 100 * id, y: 50, l: 0, t: 0, w: 200, h: 20 });

describe("Lume: barras de ajuste", () => {
  it("número, porcentagem e limites", () => {
    expect(numeroDaBarra("40", "18 de 0 a 100")).toBe(40); expect(numeroDaBarra("50%", "1 de 0 a 15")).toBe(7.5);
    expect(numeroDaBarra("300", "18 de 1 a 20")).toBe(20); expect(numeroDaBarra("mais alto", "18 de 1 a 20")).toBeNull();
  });
  it("escrever numa barra vira ajuste, e duas saem de uma vez", () => {
    const l = [barra(1, "Mouse", "18 de 1 a 20"), barra(2, "Música", "100 de 0 a 100")];
    const r = lerPassos({ passos: [{ acao: "escrever", id: 1, texto: "12", fala: "" }, { acao: "escrever", id: 2, texto: "50%", fala: "" }] }, l);
    expect(r.passos.map((p) => [p.acao, p.alvo, p.valor, p.x])).toEqual([["ajustar", "Mouse", 12, 100], ["ajustar", "Música", 50, 200]]);
    expect(() => lerPassos({ passos: [{ acao: "escrever", id: 1, texto: "menos", fala: "" }] }, l)).toThrow(/só o número/);
  });
});
