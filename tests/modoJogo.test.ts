import { describe, expect, it } from "vitest";
import { jogoNaFrente } from "../src/services/modoJogo";

describe("modo jogo (08/12)", () => {
  it("jogo em tela cheia na frente: quieto; área de trabalho e o próprio ELYSIUM não contam", () => {
    expect(jogoNaFrente(3, false, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(2, false, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(5, true, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(5, false, "chrome")).toBe(false);
    expect(jogoNaFrente(3, true, "explorer")).toBe(false);
    expect(jogoNaFrente(2, true, "ELYSIUM")).toBe(false);
  });
});
