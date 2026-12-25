import { beforeEach, describe, expect, it, vi } from "vitest";
const falham = new Set<string>();
vi.mock("../src/services/presetsStore", () => ({ getPreset: () => ({ description: "Modo estudo", actions: [{ action: "a" }, { action: "b" }] }) }));
vi.mock("../src/actions/router", () => ({ routeAction: async (a: { action: string }) => { if (falham.has(a.action)) throw new Error("não abriu"); return "ok"; } }));
import { runPreset } from "../src/actions/runPreset";

beforeEach(() => { falham.clear(); });
describe("preset", () => {
  it("deu tudo certo: ativado", async () => { expect(await runPreset("estudo")).toBe("Modo estudo ativado!"); });
  it("uma parte falhou: segue com o resto e conta", async () => {
    falham.add("a");
    expect(await runPreset("estudo")).toBe("Modo estudo ativado, mas 1 de 2 partes não deu certo.");
  });
  it("nada deu certo: não diz que ativou", async () => {
    falham.add("a"); falham.add("b");
    expect(await runPreset("estudo")).toBe("Modo estudo: não consegui fazer nenhuma parte.");
  });
});
