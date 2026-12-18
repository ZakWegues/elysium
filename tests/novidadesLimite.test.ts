import { describe, expect, it, vi } from "vitest";
vi.mock("electron-store", () => ({ default: class { private m = new Map(); get(k: string) { return this.m.get(k); } set(o: Record<string, unknown>) { for (const [k, v] of Object.entries(o)) this.m.set(k, v); } } }));
const { searchWeb } = vi.hoisted(() => ({ searchWeb: vi.fn() }));
vi.mock("../src/services/webSearch", () => ({ searchWeb }));
vi.mock("../src/main/config", () => ({ getConfig: () => ({ assuntosBriefing: ["IA", "Cinema"] }), setOverride: () => {} }));
import { buscarNovidades, semAvisoDeLimite } from "../src/services/novidades";

const AVISO = "Minha ferramenta de pesquisa atingiu o limite de consultas por minuto. Aguarde um pouquinho e pergunte de novo!";

describe("17/12: pesquisa no limite não vira tópico do resumo", () => {
  it("o tema no limite fica de fora, o bom aparece e uma nova rodada completa depois", async () => {
    vi.useFakeTimers();
    searchWeb.mockImplementation(async (q: string) => (q.includes("inteligência artificial") ? "- Gemini 4 foi lançado pelo Google hoje cedo" : AVISO));
    const agora = new Date(2026, 11, 17, 10);
    vi.setSystemTime(agora); // a rodada de novo usa o relógio de agora
    const r = await buscarNovidades(agora);
    expect(r).toEqual([{ tema: "IA", topicos: ["Gemini 4 foi lançado pelo Google hoje cedo"] }]);
    expect(JSON.stringify(r)).not.toMatch(/limite/);

    // Passou o limite: a rodada agendada busca só o que faltou.
    searchWeb.mockClear();
    searchWeb.mockResolvedValue("- Duna 3 estreia nos cinemas nesta quinta-feira");
    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(searchWeb).toHaveBeenCalledTimes(1);
    expect(searchWeb.mock.calls[0][0]).toContain("cinemas");
    vi.useRealTimers();
  });
  it("o que ficou guardado com o aviso sai do resumo (o tema volta a faltar)", () => {
    expect(semAvisoDeLimite([
      { tema: "Cinema", topicos: [AVISO] },
      { tema: "Jogos", topicos: [AVISO, "GTA 6 ganhou data nova de lançamento"] },
    ])).toEqual([{ tema: "Jogos", topicos: ["GTA 6 ganhou data nova de lançamento"] }]);
  });
});
