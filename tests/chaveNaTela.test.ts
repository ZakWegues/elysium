import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import { resumoDaChave } from "../src/main/config";

const ler = (p: string) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");

describe("a chave da Groq não volta para a tela (26/12)", () => {
  it("só se existe e os quatro últimos", () => {
    const chave = `gsk_${"a".repeat(40)}WXYZ`;
    expect(resumoDaChave(chave)).toEqual({ existe: true, final: "WXYZ" });
    expect(JSON.stringify(resumoDaChave(chave))).not.toContain("gsk_");
    expect(resumoDaChave("")).toEqual({ existe: false, final: "" });
    expect(resumoDaChave("curta")).toEqual({ existe: true, final: "" });
  });
  it("nenhum canal da tela devolve a chave inteira", () => {
    expect(ler("src/main/main.ts")).not.toMatch(/ipcMain\.handle\([^\n]*=> get(Api|Gemini|OpenRouter|Tavily)Key\(\)\)/);
    expect(ler("src/renderer/preload-dashboard.ts")).not.toContain("get-api-key");
  });
});
