import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "." }, safeStorage: {} }));
vi.mock("electron-store", () => ({ default: class { get() { return undefined; } set() { /* nada */ } } }));
import { testarChaveGroq } from "../src/services/catalogoGroq";

const boa = "gsk_" + "a".repeat(40);
const responde = (status: number) => (async () => new Response("{}", { status })) as unknown as typeof fetch;

describe("primeira abertura: a chave é testada antes de guardar", () => {
  it("chave certa passa; recusada, fora do ar e sem internet dizem o motivo", async () => {
    expect(await testarChaveGroq(` ${boa} `, responde(200))).toEqual({ ok: true, motivo: "" });
    expect((await testarChaveGroq(boa, responde(401))).motivo).toMatch(/recusou/);
    expect((await testarChaveGroq(boa, responde(503))).motivo).toMatch(/um minuto/);
    expect((await testarChaveGroq(boa, (async () => { throw new Error("x"); }) as unknown as typeof fetch)).motivo).toMatch(/Sem internet/);
  });
  it("texto que não é chave nem sai do PC", async () => {
    const busca = vi.fn();
    expect((await testarChaveGroq("abc", busca as unknown as typeof fetch)).ok).toBe(false);
    expect(busca).not.toHaveBeenCalled();
  });
});
