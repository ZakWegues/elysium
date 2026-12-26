import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { instaladorEhDaEtiqueta } from "../src/services/versaoDoInstalador";

const pc = vi.hoisted(() => ({ pasta: "", saida: "", abertos: [] as string[] }));
vi.mock("electron", () => ({ app: { getPath: () => pc.pasta, getVersion: () => "2.116.0", isPackaged: true, quit: () => {} } }));
vi.mock("../src/actions/ps", () => ({ rodarPs: async () => ({ saida: pc.saida, erro: "", codigo: 0 }) }));
vi.mock("../src/main/config", () => ({ getConfig: () => ({}), getGithubToken: () => "x" }));
vi.mock("../src/services/modoJogo", () => ({ emJogo: async () => false }));
vi.mock("node:child_process", async (original) => ({
  ...await original<typeof import("node:child_process")>(),
  // Nada é aberto de verdade: só anota.
  spawn: (exe: string) => { pc.abertos.push(exe); return { once(ev: string, f: () => void) { if (ev === "spawn") f(); return this; }, unref() {} }; },
}));

describe("o instalador é mesmo o da versão anunciada (25/12)", () => {
  it("aceita a versão da etiqueta, como o Windows a escreve", () => {
    expect(instaladorEhDaEtiqueta("2.116.0", "2.116.0")).toBe(true);
    expect(instaladorEhDaEtiqueta("2.116.0.0", "v2.116.0")).toBe(true);
    expect(instaladorEhDaEtiqueta(" 2.120.0 ", "2.120")).toBe(true);
  });
  it("recusa instalador antigo com etiqueta nova, e o que não diz a versão", () => {
    expect(instaladorEhDaEtiqueta("2.100.0", "2.117.0")).toBe(false);
    expect(instaladorEhDaEtiqueta("2.11.0", "2.110.0")).toBe(false);
    expect(instaladorEhDaEtiqueta("", "2.117.0")).toBe(false);
    expect(instaladorEhDaEtiqueta("", "")).toBe(false);
  });
  it.each([["2.117.0", true], ["2.100.0", false]])("instalador %s anunciado como 2.117.0: abre? %s", async (dentro, abre) => {
    vi.resetModules();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    pc.pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-instala-"));
    pc.abertos.length = 0;
    vi.stubGlobal("fetch", async (u: string) => new Response(!/releases\?/.test(u) ? "abc" : JSON.stringify(/elysium-m/.test(u) ? [] : [
      { tag_name: "v2.117.0", body: "", published_at: "", draft: false, prerelease: false, assets: [{ id: 1, name: "ELYSIUM-Setup-2.117.0.exe", size: 3 }] },
    ])));
    const m = await import("../src/services/atualizacao");
    // Passou na chegada; na hora de instalar o arquivo é conferido de novo.
    pc.saida = `Valid|${m.ASSINATURAS_ACEITAS[0]}|2.117.0`;
    await m.verificarAtualizacoes();
    await vi.waitFor(() => expect(m.estadoAtualizacao().desktop?.pronto).toBe(true));
    pc.saida = `Valid|${m.ASSINATURAS_ACEITAS[0]}|${dentro}`;
    expect((await m.instalarAtualizacaoDesktop()).ok).toBe(abre);
    expect(pc.abertos).toHaveLength(abre ? 1 : 0);
    vi.unstubAllGlobals();
    fs.rmSync(pc.pasta, { recursive: true, force: true });
  });
});
