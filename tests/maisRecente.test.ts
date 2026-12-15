import { describe, expect, it } from "vitest";
import { mudouDepois } from "../src/services/maisRecente";

// 16/12: a fila do Hoje do celular sem internet — na sincronia vale a mudança mais recente.
describe("mais recente ganha", () => {
  it("mudou no PC depois da mudança do celular: ignora a do celular", () => {
    expect(mudouDepois(2_000, 1_000)).toBe(true);
  });
  it("a do celular é mais nova: aplica", () => {
    expect(mudouDepois(1_000, 2_000)).toBe(false);
  });
  it("sem `em` (celular antigo ou na hora) ou nunca mudou: aplica", () => {
    expect(mudouDepois(2_000, undefined)).toBe(false);
    expect(mudouDepois(undefined, 1_000)).toBe(false);
    expect(mudouDepois(2_000, "ontem")).toBe(false);
  });
});
