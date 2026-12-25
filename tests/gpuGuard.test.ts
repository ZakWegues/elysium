import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pc = vi.hoisted(() => ({ lista: "", falha: false, vezes: 0 }));
vi.mock("node:child_process", async (original) => ({
  ...(await original<typeof import("node:child_process")>()),
  execFile: (_p: string, _a: string[], _o: unknown, fim: (e: Error | null, s: string) => void) => { pc.vezes++; fim(pc.falha ? new Error("x") : null, pc.lista); },
}));

const linha = (n: string) => `"${n}","1234","Console","1","10.000 K"`;
let quemOcupaGpu: () => Promise<string | null>;
beforeEach(async () => {
  vi.useFakeTimers();
  Object.assign(pc, { lista: "", falha: false, vezes: 0 });
  vi.resetModules();
  ({ quemOcupaGpu } = await import("../src/services/gpuGuard"));
});
afterEach(() => { vi.useRealTimers(); });

describe("placa de vídeo ocupada por jogo", () => {
  it("acha o jogo da lista em qualquer lugar, sem ligar para maiúscula", async () => {
    pc.lista = [linha("explorer.exe"), linha("FORTNITEClient-Win64-Shipping.exe"), linha("chrome.exe")].join("\r\n");
    expect(await quemOcupaGpu()).toBe("fortniteclient-win64-shipping");
  });

  it("nome parecido não conta", async () => {
    pc.lista = [linha("cs2helper.exe"), linha("explorer.exe")].join("\r\n");
    expect(await quemOcupaGpu()).toBeNull();
  });

  it("pergunta ao Windows no máximo uma vez a cada 15 s", async () => {
    expect(await quemOcupaGpu()).toBeNull();
    pc.lista = linha("cs2.exe");
    expect(await quemOcupaGpu()).toBeNull();
    expect(pc.vezes).toBe(1);
    vi.advanceTimersByTime(15_000);
    expect(await quemOcupaGpu()).toBe("cs2");
  });

  it("se a leitura falhar, vale como livre", async () => {
    pc.falha = true;
    expect(await quemOcupaGpu()).toBeNull();
  });
});
