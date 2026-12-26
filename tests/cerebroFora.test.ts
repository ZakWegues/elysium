import { describe, expect, it } from "vitest";
import { falaDaFalha as motivoDaFalha } from "../src/services/errors";
import * as fs from "node:fs";
import * as path from "node:path";
import { enderecoLocal } from "../src/services/ollamaVivo";

describe("cérebro fora do ar (fase 12)", () => {
  it("diz a causa em vez de 'não entendi'", () => {
    expect(motivoDaFalha('HTTP 429 {"error":{"message":"Rate limit reached ... Please try again in 10.7925s."}}')).toMatch(/Em 11 segundos/);
    expect(motivoDaFalha("não consegui falar com o Ollama: TypeError: fetch failed")).toMatch(/modelo deste PC/);
    expect(motivoDaFalha("resposta sem ação aproveitável")).toMatch(/não consegui responder/);
  });

  it("só tenta subir Ollama local", () => {
    expect(enderecoLocal("http://127.0.0.1:11434")).toBe(true);
    expect(enderecoLocal("http://localhost:11434")).toBe(true);
    expect(enderecoLocal("http://192.168.0.40:11434")).toBe(false);
  });

  it("15/12: o pedido sobe o Ollama sozinho só pelo servidor escondido, nunca no jogo; o app da bandeja só pelo clique", () => {
    const ler = (a: string) => fs.readFileSync(path.join(__dirname, "..", a), "utf8").replace(/\r\n/g, "\n");
    // O pedido nunca força (forçar = clique do dono, que pode abrir o app da bandeja).
    expect(ler("src/services/llm.ts")).toMatch(/garantirOllama\(baseOllama\(\)\)/);
    expect(ler("src/services/llm.ts")).not.toMatch(/garantirOllama\([^)]*true\)/);
    expect(ler("src/main/main.ts")).not.toMatch(/garantirOllama/);
    expect(ler("src/services/saude.ts")).toMatch(/garantirOllama\(baseDoOllama\(\), true\)/);
    const vivo = ler("src/services/ollamaVivo.ts");
    expect(vivo).toMatch(/if \(!forcar && \(await emJogo\(\)\)\) return false;/);
    expect(vivo).toMatch(/executaveis\(\)\.filter\(\(x\) => forcar \|\| x\.args\.length\)/);
  });
});
