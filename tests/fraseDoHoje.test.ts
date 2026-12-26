import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getVersion: () => "0" }, safeStorage: {} }));
vi.mock("electron-store", () => ({ default: class { o: Record<string, unknown>; constructor(c: { defaults?: Record<string, unknown> }) { this.o = { ...c?.defaults }; } get(k: string, d?: unknown) { return this.o[k] ?? d; } set(k: string, v: unknown) { this.o[k] = v; } } }));
vi.mock("../src/main/config", async (original) => ({
  ...(await original<object>()),
  getConfig: () => ({ ollamaReserva: false, brainModel: "openai/gpt-oss-120b", ollamaChatModel: "q" }),
  getApiKey: () => "g", getGeminiKey: () => "", getOpenRouterKey: () => "o", marcarModeloMorto: () => {},
}));
const { arrumarFrase, fraseHumana } = await import("../src/services/hoje");
const { ideiaDoDia } = await import("../src/services/ideiasDoDia");
const { zerarCotas } = await import("../src/services/cotaProvedores");

const RESERVA = "Dia livre por aqui.";
const agora = new Date(2026, 11, 25, 9);
/** Um dia inventado; o nome da tarefa muda para não cair na frase guardada do teste anterior. */
const dia = (tarefa: string) => ({ tarefas: [{ id: "1", texto: tarefa, feita: false, criadaEm: 0, origem: "manual", prazo: new Date(2026, 11, 25, 15).getTime() }], habitos: [], alertas: [], timers: [], clima: null }) as never;
const responder = (f: (modelo: string) => string | null | Promise<string>) => vi.stubGlobal("fetch", async (_u: string, i: RequestInit) => new Response(JSON.stringify({ choices: [{ message: { content: await f(JSON.parse(String(i.body)).model) }, finish_reason: "stop" }] })));

describe("a frase do Hoje (25/12: 16 descartadas em 6 dias, todas com 0 caracteres)", () => {
  beforeEach(() => { zerarCotas(); vi.spyOn(console, "warn").mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("o primeiro modelo vem vazio: a frase do segundo vale", async () => {
    responder((m) => (m.includes("20b") ? null : "\"O relatório vence às 15h.\nDepois disso, a tarde é sua.\""));
    expect(await fraseHumana(dia("Relatório"), RESERVA, "", agora)).toBe("O relatório vence às 15h. Depois disso, a tarde é sua.");
  });

  it("todos vazios, ou um texto enorme: vai a frase fixa", async () => {
    responder(() => null);
    expect(await fraseHumana(dia("Consulta"), RESERVA, "", agora)).toBe(RESERVA);
    responder(() => "a".repeat(500));
    expect(await fraseHumana(dia("Mercado"), RESERVA, "", agora)).toBe(RESERVA);
  });

  it("comprida ou com o raciocínio junto: fica o que presta, em vez de ir tudo fora", async () => {
    const longa = `<think>preciso ser breve</think>**O relatório vence às 15h.** Depois a tarde é sua. ${"E ainda dá para falar de muita coisa que ninguém perguntou agora. ".repeat(8)}`;
    const frase = arrumarFrase(longa);
    expect(frase).toMatch(/^O relatório vence às 15h\. Depois a tarde é sua\./);
    expect(frase.length).toBeLessThanOrEqual(260);
    expect(frase).toMatch(/\.$/);
    responder(() => longa);
    expect(await fraseHumana(dia("Longa"), RESERVA, "", agora)).toBe(frase);
  });

  it("um grau de diferença não pede outra frase", async () => {
    let n = 0;
    responder(() => { n++; return "Leva o guarda-chuva."; });
    const com = (t: number) => ({ ...(dia("Clima") as object), clima: { temperatura: t, descricao: "nublado", chuvaHoje: true } }) as never;
    await fraseHumana(com(22), RESERVA, "", agora);
    await fraseHumana(com(23), RESERVA, "", agora);
    expect(n).toBe(1);
  });

  it("modelo lento não segura a página, e a frase dele aparece na próxima", async () => {
    let soltar!: (t: string) => void;
    responder(() => new Promise<string>((ok) => { soltar = ok; }));
    expect(await fraseHumana(dia("Prova"), RESERVA, "", agora, 40)).toBe(RESERVA);
    soltar("A prova é hoje às 15h, vai com calma.");
    await new Promise((r) => setTimeout(r, 20));
    expect(await fraseHumana(dia("Prova"), RESERVA, "", agora, 40)).toBe("A prova é hoje às 15h, vai com calma.");
  });

  it("a ideia do dia também não segura: vai a fixa, e a do modelo fica para a próxima abertura", async () => {
    let soltar!: (t: string) => void, pediu = 0;
    responder(() => { pediu++; return new Promise<string>((ok) => { soltar = ok; }); });
    const fixa = await ideiaDoDia([], false, agora, 40);
    expect(await ideiaDoDia([], false, agora, 40)).toBe(fixa);
    expect(pediu).toBe(1);
    soltar("Que tal um filme antigo hoje à noite?");
    await new Promise((r) => setTimeout(r, 20));
    expect(await ideiaDoDia([], false, agora, 40)).toBe("Que tal um filme antigo hoje à noite?");
  });

  it("pediu outra ideia enquanto a primeira vinha: a atrasada não passa por cima", async () => {
    const outroDia = new Date(2026, 11, 26, 9), soltar: ((t: string) => void)[] = [];
    responder(() => new Promise<string>((ok) => { soltar.push(ok); }));
    await ideiaDoDia([], false, outroDia, 10);
    const nova = ideiaDoDia([], true, outroDia);
    await vi.waitFor(() => expect(soltar).toHaveLength(2));
    soltar[1]("Aprender um acorde novo.");
    expect(await nova).toBe("Aprender um acorde novo.");
    soltar[0]("Atrasada.");
    await new Promise((r) => setTimeout(r, 20));
    expect(await ideiaDoDia([], false, outroDia, 10)).toBe("Aprender um acorde novo.");
  });
});
