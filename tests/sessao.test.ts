import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dados = fs.mkdtempSync(path.join(os.tmpdir(), "elysium-sessao-"));
vi.mock("electron", () => ({ app: { getPath: () => dados, getVersion: () => "2.114.0" } }));

/**
 * 25/12: em 7 dias o log acusou 6 sessões que "terminaram sem fechar". Duas eram o Windows
 * desligando e quatro o PC apagando de repente: nenhuma era queda do app.
 */
describe("a marca da sessão", () => {
  const marca = path.join(dados, "logs", "sessao.json");
  const min = 60_000;
  let avisos: string[];
  let log: typeof import("../src/main/logArquivo");

  beforeEach(async () => {
    fs.rmSync(path.join(dados, "logs"), { recursive: true, force: true });
    vi.resetModules();
    vi.useFakeTimers();
    avisos = [];
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation((t: string) => { avisos.push(t); });
    log = await import("../src/main/logArquivo");
    log.iniciarLogEmArquivo();
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("fechar apaga a marca, e ela não volta no minuto seguinte", () => {
    log.abrirSessao();
    expect(fs.existsSync(marca)).toBe(true);
    log.fecharSessao("desligando");
    vi.advanceTimersByTime(3 * min);
    expect(fs.existsSync(marca)).toBe(false);
  });

  it("sem marca não há aviso", () => {
    log.abrirSessao();
    expect(avisos).toEqual([]);
  });

  it("o app sumiu com o PC ligado: é queda do app", () => {
    const agora = Date.now();
    fs.writeFileSync(marca, JSON.stringify({ versao: "2.114.0", inicio: agora - 90 * min, vivoEm: agora - 2 * min }));
    log.abrirSessao(agora - 300 * min);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/terminou sem fechar/);
    expect(avisos[0]).not.toMatch(/o PC/);
  });

  it("o PC ligou depois da última batida: diz isso, sem dar a causa como certa", () => {
    const agora = Date.now();
    fs.writeFileSync(marca, JSON.stringify({ versao: "2.114.0", inicio: agora - 90 * min, vivoEm: agora - 2 * min }));
    log.abrirSessao(agora - 40_000);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/terminou sem fechar.*o PC foi ligado de novo às \d\d:\d\d/);
    expect(avisos[0]).not.toMatch(/porque|desligou/);
  });

  it("marca estragada pelo desligamento também avisa", () => {
    fs.writeFileSync(marca, "\0".repeat(66));
    log.abrirSessao();
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/marca ilegível/);
  });
});
