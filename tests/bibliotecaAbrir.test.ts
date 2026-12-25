import { describe, expect, it, vi } from "vitest";
import { abrirJogo, podeAbrir, type Portas } from "../src/services/biblioteca/abrir";
import type { Jogo } from "../src/services/biblioteca/lojas";

const jogo = (id: string, x: Partial<Jogo> = {}): Jogo => ({ id, nome: id, loja: "steam", pasta: `C:/${id}`, processos: [id], exe: null, bytes: 1, ultimoUso: null, abrir: { url: "steam://rungameid/10" }, ...x });

describe("abrir", () => {
  const portas = (): Portas & { url: ReturnType<typeof vi.fn>; exe: ReturnType<typeof vi.fn> } => ({ url: vi.fn(async () => {}), exe: vi.fn(async () => {}), existe: () => true });
  it("vai pela loja; id fora da lista não abre nada", async () => {
    const p = portas();
    await abrirJogo("a", [jogo("a")], p);
    expect(p.url).toHaveBeenCalledWith("steam://rungameid/10");
    await expect(abrirJogo("C:/Windows/System32/cmd.exe", [jogo("a")], p)).rejects.toThrow("não está na sua lista");
    expect(p.url).toHaveBeenCalledTimes(1);
    expect(p.exe).not.toHaveBeenCalled();
  });
  it("só as portas conhecidas", () => {
    for (const url of ["steam://run/10//-x", "steam://rungameid/10?x", "https://mau.com", "com.epicgames.launcher://apps/x?action=uninstall", "file:///c:/x.exe"]) expect(podeAbrir({ url }), url).toBe(false);
    expect(podeAbrir({ url: "com.epicgames.launcher://apps/fn%3A4fe7%3AFortnite?action=launch&silent=true" })).toBe(true);
    expect(podeAbrir({ exe: "jogo.exe" })).toBe(false);
    expect(podeAbrir({ exe: "D:\\x\\jogo.bat" })).toBe(false);
    expect(podeAbrir(null)).toBe(false);
  });
  it("executável que sumiu: diz, sem tentar", async () => {
    const p = { ...portas(), existe: () => false };
    await expect(abrirJogo("a", [jogo("a", { abrir: { exe: "D:\\x\\jogo.exe" } })], p)).rejects.toThrow("não está mais");
    expect(p.exe).not.toHaveBeenCalled();
  });
});
