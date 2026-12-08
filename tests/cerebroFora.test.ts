import { describe, expect, it } from "vitest";
import { motivoDaFalha } from "../src/services/brain";
import * as fs from "node:fs";
import * as path from "node:path";
import { enderecoLocal } from "../src/services/ollamaVivo";

describe("cérebro fora do ar (fase 12)", () => {
  it("diz a causa em vez de 'não entendi'", () => {
    expect(motivoDaFalha('HTTP 429 {"error":{"message":"Rate limit reached ... Please try again in 10.7925s."}}')).toMatch(/pausa de 11 segundos/);
    expect(motivoDaFalha("não consegui falar com o Ollama: TypeError: fetch failed")).toMatch(/Ollama/);
    expect(motivoDaFalha("resposta sem ação aproveitável")).toMatch(/não respondeu/);
  });

  it("só tenta subir Ollama local", () => {
    expect(enderecoLocal("http://127.0.0.1:11434")).toBe(true);
    expect(enderecoLocal("http://localhost:11434")).toBe(true);
    expect(enderecoLocal("http://192.168.0.40:11434")).toBe(false);
  });

  it("08/12: o Ollama só liga pelo clique (Saúde/celular), nunca sozinho no pedido nem ao abrir", () => {
    const ler = (a: string) => fs.readFileSync(path.join(__dirname, "..", a), "utf8");
    expect(ler("src/services/llm.ts")).not.toMatch(/garantirOllama/);
    expect(ler("src/main/main.ts")).not.toMatch(/garantirOllama/);
    expect(ler("src/services/saude.ts")).toMatch(/garantirOllama\(baseDoOllama\(\), true\)/);
  });
});
