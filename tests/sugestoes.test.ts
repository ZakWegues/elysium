import { beforeEach, describe, expect, it, vi } from "vitest";

const f = vi.hoisted(() => ({ padroes: [] as { chave: string; pedido: string; hora: string }[], ofertas: 0, quebra: false }));
vi.mock("../src/actions/systemInfo", () => ({
  getDashboardTelemetry: async () => { if (f.quebra) throw new Error("x"); return { disks: [{ name: "C:", usedPct: 92, freeGB: 18 }], cpu_temp: 90, ram_pct: 91, battery_pct: 100 }; },
  getTopProcesses: async () => { if (f.quebra) throw new Error("x"); return []; },
}));
vi.mock("../src/services/spotify", () => ({ getNowPlaying: async () => { throw new Error("fora"); } }));
vi.mock("../src/services/clima", () => ({ climaAgora: async () => null }));
vi.mock("../src/services/padroes", () => ({ padroesParaOferecer: () => f.padroes, contarOferta: () => { f.ofertas++; }, textoDaOferta: () => "" }));

import { listarSugestoes } from "../src/services/sugestoes";
import { createReminder } from "../src/services/scheduler";

beforeEach(() => { Object.assign(f, { padroes: [], ofertas: 0, quebra: false }); });

describe("sugestões da Início", () => {
  it("quatro no máximo, sem repetir, com o aviso do disco levando ao lugar certo", async () => {
    let disco: Awaited<ReturnType<typeof listarSugestoes>>[number] | undefined;
    for (let i = 0; i < 30; i++) {
      const l = await listarSugestoes();
      expect(l).toHaveLength(4);
      expect(new Set(l.map((x) => x.texto)).size).toBe(4);
      disco ??= l.find((x) => x.texto === "Disco C: com 18 GB livres");
    }
    expect(disco?.acao).toEqual({ aba: "pc", painel: "armazenamento" });
  });

  it("uma parte quebrada não apaga as outras", async () => {
    f.quebra = true;
    createReminder({ text: "prova", dueAt: Date.now() + 10 * 60_000 });
    const vistas: string[] = []; for (let i = 0; i < 30; i++) vistas.push(...(await listarSugestoes()).map((x) => x.texto)); // são quatro por sorteio
    expect(vistas).toContain("prova em 10 min");
  });

  it("rotina aprendida só conta como oferecida quando apareceu mesmo", async () => {
    f.padroes = [{ chave: "toca lofi", pedido: "toca lofi", hora: "21:00" }];
    let vistas = 0;
    for (let i = 0; i < 60; i++) if ((await listarSugestoes()).some((x) => x.acao?.metodo === "padroes.aceitar")) vistas++;
    expect(vistas).toBeGreaterThan(0); expect(vistas).toBeLessThan(60);
    expect(f.ofertas).toBe(vistas);
  });
});
