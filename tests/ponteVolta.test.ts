import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A ponte sem rede de verdade: um WebSocket de mentira que cai ou abre quando o teste manda. */
const v = vi.hoisted(() => ({ socks: [] as { em: number; cair(m: string, code?: string): void; abrir(): void }[] }));
vi.mock("ws", () => ({
  default: class extends EventEmitter {
    em = Date.now();
    constructor() { super(); v.socks.push(this as never); }
    cair(m: string, code?: string) { this.emit("error", Object.assign(new Error(m), code ? { code } : {})); this.emit("close"); }
    abrir() { this.emit("open"); }
    send() {} close() {} terminate() { this.emit("close"); }
  },
}));
vi.mock("electron-store", () => ({
  default: class {
    store: Record<string, unknown> = { url: "https://ponte.exemplo", sala: "s", segredo: "x", ligada: true };
    get(k: string) { return this.store[k]; }
    set(k: string, x: unknown) { this.store[k] = x; }
  },
}));

const SEM_DNS = "getaddrinfo ENOTFOUND ponte.exemplo";
describe("a ponte volta sozinha (25/12)", () => {
  let avisos: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { vi.useFakeTimers(); vi.resetModules(); v.socks.length = 0; avisos = vi.spyOn(console, "warn").mockImplementation(() => {}); vi.spyOn(console, "log").mockImplementation(() => {}); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  const ligar = async () => { const m = await import("../src/services/ponte"); m.iniciarPonte({ tokens: () => [], atender: () => {} }); return m; };
  const ultimo = () => v.socks[v.socks.length - 1];
  /** Cai e devolve quantos segundos levou para tentar de novo. */
  const cair = async (msg: string, code?: string) => { const n = v.socks.length, t = Date.now(); ultimo().cair(msg, code); while (v.socks.length === n) await vi.advanceTimersByTimeAsync(1000); return (Date.now() - t) / 1000; };

  it("sem internet: espera crescente até 30 s, e um aviso só no registro", async () => {
    const m = await ligar();
    const esperas: number[] = [];
    for (let i = 0; i < 7; i++) esperas.push(await cair(SEM_DNS));
    expect(esperas).toEqual([2, 4, 8, 16, 30, 30, 30]);
    expect(avisos).toHaveBeenCalledTimes(1);
    ultimo().abrir();
    expect(m.estadoDaPonte().conectada).toBe(true);
    // Caiu outra vez, depois de voltar: começa do começo e avisa de novo.
    expect(await cair(SEM_DNS)).toBe(2);
    expect(avisos).toHaveBeenCalledTimes(2);
  });

  it("ponte fora do ar: vai até 5 min; motivo novo aparece, e nunca vazio", async () => {
    await ligar();
    const esperas: number[] = [];
    for (let i = 0; i < 10; i++) esperas.push(await cair("Unexpected server response: 503"));
    expect(esperas.slice(-2)).toEqual([300, 300]);
    await cair("", "ETIMEDOUT");
    expect(avisos.mock.calls.map((c) => String(c[0]))).toEqual([expect.stringContaining("503"), expect.stringContaining("ETIMEDOUT")]);
  });
});
