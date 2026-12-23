import { describe, expect, it } from "vitest";
import { desdeQuando, jogoNaFrente } from "../src/services/modoJogo";

describe("modo jogo (08/12)", () => {
  it("jogo em tela cheia na frente: quieto; área de trabalho e o próprio ELYSIUM não contam", () => {
    expect(jogoNaFrente(3, false, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(2, false, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(5, true, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(5, false, "chrome")).toBe(false);
    expect(jogoNaFrente(3, true, "explorer")).toBe(false);
    expect(jogoNaFrente(2, true, "ELYSIUM")).toBe(false);
  });
  it("jogando desde: só jogo; vídeo em tela cheia no navegador não conta horas", () => {
    expect(desdeQuando(true, "FortniteClient-Win64-Shipping", 1000)).toBe(1000);
    expect(desdeQuando(true, "chrome", 1000)).toBeNull();
    expect(desdeQuando(false, "FortniteClient-Win64-Shipping", 1000)).toBeNull();
    expect(desdeQuando(true, "jogo", 0)).toBeNull();
  });
});
