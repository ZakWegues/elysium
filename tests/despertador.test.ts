import { describe, expect, it } from "vitest";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { tokensQueValem, urlDoDespertador } from "../src/despertador/regras";

const agora = 1_800_000_000_000;

describe("despertador (29/11)", () => {
  it("08/12: só abre o app por pedido do celular — nada de reabrir sozinho no meio de um jogo", () => {
    const fonte = fs.readFileSync(path.join(__dirname, "../src/despertador/despertador.ts"), "utf8");
    const aberturas = fonte.match(/abrirApp\("[^"]+"\)/g) ?? [];
    expect(aberturas.length).toBeGreaterThan(0);
    for (const a of aberturas) expect(a).toMatch(/pedido do celular/);
    expect(fonte).toContain("--pelo-celular");
  });

  it("endereço na ponte só com https e sala válida", () => {
    expect(urlDoDespertador("https://elysium-ponte.x.workers.dev/", "0123456789abcdef0123456789abcdef")).toBe("wss://elysium-ponte.x.workers.dev/desp/0123456789abcdef0123456789abcdef");
    expect(urlDoDespertador("http://x", "0123456789abcdef0123456789abcdef")).toBeNull();
    expect(urlDoDespertador("https://x", "sala")).toBeNull();
  });

  it("os tokens da rede de casa são os mesmos do servidor (por aparelho, e o mestre enquanto vale)", () => {
    const mestre = "m".repeat(64);
    const doAparelho = crypto.createHmac("sha256", mestre).update("aparelho:abc").digest("hex");
    expect(tokensQueValem(mestre, { lista: [{ id: "abc" }], mestreAte: agora + 1 }, agora)).toEqual([doAparelho, mestre]);
    expect(tokensQueValem(mestre, { lista: [{ id: "abc" }], mestreAte: agora - 1 }, agora)).toEqual([doAparelho]);
    expect(tokensQueValem("", { lista: [{ id: "abc" }] }, agora)).toEqual([]);
  });
});
