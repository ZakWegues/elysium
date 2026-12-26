import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

const RAIZ = path.resolve(__dirname, "..");
const temCelular = fs.existsSync(path.join(process.env.ELYSIUM_M ?? path.resolve(RAIZ, "..", "elysium-m"), "src", "lib", "treinoAtivo.ts"));

describe("21/12: regras do celular copiadas para o PC", () => {
  it.skipIf(!temCelular)("a cópia está em dia (senão: node scripts/copiar-do-celular.mjs)", async () => {
    const { gerar } = await import("../scripts/copiar-do-celular.mjs") as { gerar: () => Record<string, string> };
    for (const [arq, texto] of Object.entries(gerar())) {
      const tem = fs.readFileSync(path.join(RAIZ, arq), "utf8").replace(/\r\n/g, "\n");
      expect(tem === texto, `${arq} está velho`).toBe(true);
    }
  }, 30_000);
});
