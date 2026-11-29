import { describe, expect, it } from "vitest";
import * as crypto from "node:crypto";
import { deveReabrir, tokensQueValem, urlDoDespertador } from "../src/despertador/regras";

const agora = 1_800_000_000_000;

describe("despertador (29/11)", () => {
  it("reabre só quando o app caiu de verdade, e no máximo 3 vezes em 10 min", () => {
    const base = { jaEsteveVivo: true, falhasSeguidas: 2, marca: {}, reaberturas: [] as number[], agora };
    expect(deveReabrir(base)).toBe(true);
    expect(deveReabrir({ ...base, falhasSeguidas: 1 })).toBe(false);
    expect(deveReabrir({ ...base, jaEsteveVivo: false })).toBe(false);
    // O dono saiu pelo "Sair": fica fechado (o botão do celular ainda abre).
    expect(deveReabrir({ ...base, marca: { saiu: true } })).toBe(false);
    // Instalando atualização.
    expect(deveReabrir({ ...base, marca: { pausaAte: agora + 60_000 } })).toBe(false);
    expect(deveReabrir({ ...base, marca: { pausaAte: agora - 1 } })).toBe(true);
    expect(deveReabrir({ ...base, reaberturas: [agora - 60_000, agora - 120_000, agora - 180_000] })).toBe(false);
    expect(deveReabrir({ ...base, reaberturas: [agora - 11 * 60_000, agora - 120_000, agora - 180_000] })).toBe(true);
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
