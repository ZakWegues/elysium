import { spawn } from "node:child_process";
import { describe, expect, it } from "vitest";
import { closeApp, falaDoFechar } from "../src/actions/closeApp";

describe("fechar só diz que fechou quando fechou", () => {
  it("a fala vem do que o PC mostrou depois", () => {
    expect(falaDoFechar({ codigo: 0, saida: "fechou" }, "Chrome")).toBe("Chrome fechado.");
    expect(falaDoFechar({ codigo: 0, saida: "nada" }, "Chrome")).toMatch(/não está aberto/);
    expect(falaDoFechar({ codigo: 0, saida: "aberto" }, "Chrome")).toMatch(/^Não consegui/);
    expect(falaDoFechar({ codigo: null, saida: "" }, "Chrome")).toMatch(/^Não consegui/);
  });

  it.runIf(process.env.ELY_PROCESSO_DE_TESTE)("no Windows de verdade, com um programa só do teste", async () => {
    expect(await closeApp("elytesteping")).toMatch(/não está aberto/);
    const p = spawn(process.env.ELY_PROCESSO_DE_TESTE!, ["-t", "127.0.0.1"], { stdio: "ignore", windowsHide: true });
    await new Promise((r) => setTimeout(r, 500));
    expect(await closeApp("elytesteping")).toBe("elytesteping fechado.");
    expect(p.exitCode !== null || p.signalCode !== null || p.killed || !(await vivo(p.pid!))).toBe(true);
  }, 40_000);
});

async function vivo(pid: number): Promise<boolean> { try { process.kill(pid, 0); return true; } catch { return false; } }
