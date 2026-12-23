import { describe, expect, it, vi } from "vitest";
vi.mock("../src/services/brain", () => ({ promptDeConversa: () => "" }));
vi.mock("../src/services/cadeia", () => ({ naCadeia: vi.fn() }));
vi.mock("../src/services/medirProvedores", () => ({ nomeDoElo: () => "x" }));
vi.mock("../src/services/llm", () => ({ callChat: vi.fn() }));
import { FALAS, notaDoJeito, resumirBancada } from "../src/services/bancada";

const nota = (fala: string, r: string, antes?: [string, string]) => notaDoJeito({ fala, antes }, r);

describe("bancada da conversa", () => {
  it("20 falas, sem repetir", () => {
    expect(FALAS).toHaveLength(20);
    expect(new Set(FALAS.map((f) => f.fala)).size).toBe(20);
  });
  it("resposta de amiga vale 10; de atendente e de formulário perdem pontos", () => {
    expect(nota("Fui mal na prova.", "Ah, que droga. Uma prova ruim não apaga o resto.").nota).toBe(10);
    expect(nota("Quero vender doce.", "Legal! Qual seria a sua meta de vendas?").motivos).toEqual(["pergunta de formulário", "termina em pergunta"]);
    expect(nota("Fui mal na prova.", "Sinto muito. Se precisar, é só chamar.").motivos).toContain("fala de atendente");
    expect(nota("Praia ou montanha?", "Como assistente, não tenho preferência.").nota).toBeLessThanOrEqual(5);
    expect(nota("Oi", "").nota).toBe(0);
  });
  it("perguntar duas vezes seguidas, ou na despedida, pesa mais", () => {
    expect(nota("Vou fazer um bolo.", "Boa! Tem cenoura aí?", ["Fome.", "O que tem na geladeira?"]).motivos).toEqual(["perguntou de novo"]);
    expect(nota("Valeu, boa noite!", "Boa noite! Quer mais alguma coisa?").motivos).toEqual(["perguntou de novo"]);
  });
  it("na voz não cabe lista nem texto longo; no chat escrito cabe", () => {
    const longa = "palavra ".repeat(90);
    expect(nota("Explica o motor.", longa).motivos).toEqual(["longa demais para voz"]);
    expect(notaDoJeito({ fala: "Explica o motor.", canal: "texto" }, `- um\n- dois\n${longa}`).nota).toBe(10);
  });
  it("resumo: média, perguntas, falhas e tempo do meio", () => {
    const i = (ms: number | null, n: number, resposta = "a.") => ({ fala: "", resposta, elo: "", ms, nota: n, motivos: [] });
    expect(resumirBancada([i(500, 10), i(900, 9, "e aí?"), i(null, 0, "")])).toMatchObject({ nota: 6.3, perguntas: 1, falhas: 1, msMediana: 900 });
  });
});
