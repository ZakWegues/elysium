import { beforeEach, describe, expect, it, vi } from "vitest";
import { desdeQuando, jogoNaFrente } from "../src/services/modoJogo";

const v = vi.hoisted(() => ({ chamados: [] as string[], respostas: {} as Record<string, string | Error>, estoura: [] as string[] }));
vi.mock("node:child_process", async (original) => ({
  ...(await original<typeof import("node:child_process")>()),
  execFile: (programa: string, _a: string[], _o: object, fim: (e: Error | null, s: string) => void) => {
    const nome = /maos/.test(programa) ? "maos" : "powershell", r = v.respostas[nome];
    v.chamados.push(nome);
    if (v.estoura.includes(nome)) throw new Error("spawn UNKNOWN");
    if (r instanceof Error) fim(r, ""); else fim(null, r);
  },
}));

describe("modo jogo (08/12)", () => {
  it("jogo em tela cheia na frente: quieto; área de trabalho e o próprio ELYSIUM não contam", () => {
    expect(jogoNaFrente(3, false, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(2, false, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(5, true, "FortniteClient-Win64-Shipping")).toBe(true);
    expect(jogoNaFrente(5, false, "chrome")).toBe(false);
    expect(jogoNaFrente(3, true, "explorer")).toBe(false);
    expect(jogoNaFrente(2, true, "ELYSIUM")).toBe(false);
    // A camada do Lume faz o Windows dizer "ocupado": não é jogo, a não ser que haja um de verdade.
    expect(jogoNaFrente(2, false, "claude", true)).toBe(false);
    expect(jogoNaFrente(3, false, "FortniteClient-Win64-Shipping", true)).toBe(true); expect(jogoNaFrente(2, true, "FortniteClient-Win64-Shipping", true)).toBe(true);
  });
  it("jogando desde: só jogo; vídeo em tela cheia no navegador não conta horas", () => {
    expect(desdeQuando(true, "FortniteClient-Win64-Shipping", 1000)).toBe(1000);
    expect(desdeQuando(true, "chrome", 1000)).toBeNull();
    expect(desdeQuando(false, "FortniteClient-Win64-Shipping", 1000)).toBeNull();
    expect(desdeQuando(true, "jogo", 0)).toBeNull();
  });
});

describe("25/12: quem responde se tem jogo na frente", () => {
  const { chamados } = v;
  beforeEach(() => { chamados.length = 0; v.estoura = []; vi.resetModules(); });
  const abrir = () => import("../src/services/modoJogo");

  it.runIf(process.platform === "win32")("o programa das mãos responde, e o PowerShell nem abre", async () => {
    v.respostas = { maos: "3\tFalse\tFortniteClient-Win64-Shipping\t1000\r\n", powershell: "5\tFalse\tchrome\t0" };
    const m = await abrir();
    expect(await m.emJogo()).toBe(true);
    expect(await m.jogandoDesde()).toBe(1000);
    expect(chamados).toEqual(["maos"]);
  });
  it.runIf(process.platform === "win32")("ele falhou ou disse outra coisa: volta o caminho antigo", async () => {
    for (const ruim of [new Error("ENOENT"), "", "Exceção sem tratamento"]) {
      vi.resetModules(); chamados.length = 0;
      v.respostas = { maos: ruim, powershell: "5\tTrue\tFortniteClient-Win64-Shipping\t2000\r\n" };
      const m = await abrir();
      expect(await m.jogandoDesde()).toBe(2000);
      expect(chamados).toEqual(["maos", "powershell"]);
    }
  });
  it.runIf(process.platform === "win32")("programa estragado estoura na hora: responde pela reserva, e o aviso aparece", async () => {
    v.estoura = ["maos"]; v.respostas = { powershell: "5\tTrue\tFortniteClient-Win64-Shipping\t2000\r\n" };
    expect(await (await abrir()).emJogo()).toBe(true);
    v.estoura = ["maos", "powershell"]; vi.resetModules();
    const m = await abrir();
    m.definirNossaCamada(() => { throw new Error("janela fechada"); });
    expect(await m.emJogo()).toBe(false);
    vi.resetModules();
    const avisou = vi.fn();
    (await abrir()).foraDoJogo(avisou);
    await vi.waitFor(() => expect(avisou).toHaveBeenCalledTimes(1));
  });
  it.runIf(process.platform === "win32")("os dois falharam: não é jogo, e nada quebra", async () => {
    v.respostas = { maos: new Error("x"), powershell: new Error("y") };
    const m = await abrir();
    expect(await m.emJogo()).toBe(false);
    expect(await m.jogandoDesde()).toBeNull();
  });
});
