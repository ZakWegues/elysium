import { describe, expect, it } from "vitest";
import { corDominante } from "../src/services/corDaCapa";

/** Pixels BGRA, como o `toBitmap` do Electron entrega. */
const px = (...cores: [number, number, number, number][]) => new Uint8Array(cores.flatMap(([r, g, b, a]) => [b, g, r, a]));

describe("cor da capa (01/12)", () => {
  it("a cor viva manda, o cinza quase não conta", () => {
    const cinzas = Array.from({ length: 10 }, () => [128, 128, 128, 255] as [number, number, number, number]);
    const cor = corDominante(px([220, 30, 40, 255], [210, 40, 30, 255], ...cinzas))!;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(g + 60);
    expect(r).toBeGreaterThan(b + 60);
  });
  it("transparente não conta; nada visível = null", () => {
    expect(corDominante(px([255, 0, 0, 0]))).toBeNull();
    expect(corDominante(px([0, 0, 255, 255]))).toBe("#0000FF");
  });
});
