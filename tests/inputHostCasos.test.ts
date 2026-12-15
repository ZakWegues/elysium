import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => ".", isPackaged: false }, screen: { getPrimaryDisplay: () => ({ size: { width: 1920, height: 1080 }, scaleFactor: 1 }) } }));
const { _scriptDoHost } = await import("../src/services/inputHost");

describe("host de entrada (14/12)", () => {
  it("o switch de comandos não repete caso (dois 'UP' rodavam juntos e quebravam o soltar do mouse)", () => {
    const script = _scriptDoHost();
    const ini = script.indexOf("switch ($cmd)");
    expect(ini).toBeGreaterThan(0);
    const casos = [...script.slice(ini).matchAll(/^\s*'([A-Z]+)'\s*\{/gm)].map((m) => m[1]);
    expect(casos).toContain("KEYUP");
    expect(casos.length).toBe(new Set(casos).size);
  });
});
