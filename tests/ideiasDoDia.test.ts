import { beforeEach, describe, expect, it, vi } from "vitest";
import { callChat } from "../src/services/llm";
import { dicaDoCorpo, ideiaDoDia, marcarTeste, testesFeitos } from "../src/services/ideiasDoDia";

vi.mock("../src/services/llm", () => ({ callChat: vi.fn() }));
const modelo = vi.mocked(callChat);
beforeEach(() => { modelo.mockReset(); modelo.mockRejectedValue(new Error("sem rede")); });

describe("dica e ideia do dia", () => {
  it("sem internet tem dica e ideia, e pedir outra sempre muda", async () => {
    const hora = new Date(2026, 11, 1, 9);
    let dica = (await dicaDoCorpo(false, hora)).texto, ideia = await ideiaDoDia([], false, hora);
    expect(dica && ideia).toBeTruthy();
    for (let i = 0; i < 40; i++) {
      const d = (await dicaDoCorpo(true, hora)).texto, j = await ideiaDoDia([], true, hora);
      expect(d).not.toBe(dica); expect(j).not.toBe(ideia);
      dica = d; ideia = j;
    }
  });

  it("a mesma hora não pergunta de novo; a hora seguinte, sim", async () => {
    modelo.mockResolvedValue("“Beba  água.”");
    const as9 = await dicaDoCorpo(false, new Date(2026, 11, 2, 9));
    expect(as9.texto).toBe("Beba água.");
    await dicaDoCorpo(false, new Date(2026, 11, 2, 9, 50));
    expect(modelo).toHaveBeenCalledTimes(1);
    await dicaDoCorpo(false, new Date(2026, 11, 2, 10));
    expect(modelo).toHaveBeenCalledTimes(2);
  });

  it("resposta vazia ou comprida demais cai na lista pronta", async () => {
    for (const [i, r] of ["", "x".repeat(400)].entries()) {
      modelo.mockResolvedValue(r);
      const t = await ideiaDoDia([], false, new Date(2026, 11, 3 + i));
      expect(t.length).toBeGreaterThan(10); expect(t.length).toBeLessThan(320);
    }
  });

  it("o que ele marcou como testado vale só para aquela versão", () => {
    marcarTeste("1.0", "a", true); marcarTeste("1.0", "b", true); marcarTeste("1.0", "a", false);
    expect(testesFeitos("1.0")).toEqual(["b"]);
    expect(testesFeitos("1.1")).toEqual([]);
    expect(marcarTeste("1.1", "c", true)).toEqual(["c"]);
  });
});
