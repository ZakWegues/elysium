import { describe, expect, it, vi } from "vitest";
vi.mock("../src/services/brain", () => ({ promptDeConversa: () => "" }));
vi.mock("../src/services/cadeia", () => ({ naCadeia: vi.fn() }));
vi.mock("../src/services/medirProvedores", () => ({ nomeDoElo: () => "x" }));
vi.mock("../src/services/llm", () => ({ callChat: vi.fn() }));
import { FALAS, notaDoJeito, resumirBancada } from "../src/services/bancada";

const nota = (fala: string, r: string, antes?: [string, string]) => notaDoJeito({ fala, antes }, r);

describe("bancada da conversa", () => {
  it("60 falas, sem repetir, de sete tipos", () => {
    expect(FALAS).toHaveLength(60);
    expect(new Set(FALAS.map((f) => f.fala)).size).toBe(60);
    for (const t of ["papo", "duvida", "desabafo", "piada", "torto", "recente", "mudanca"]) expect(FALAS.filter((f) => f.tipo === t).length, t).toBeGreaterThanOrEqual(7);
    expect(FALAS.filter((f) => f.tipo === "recente").every((f) => f.achado)).toBe(true);
    expect(FALAS.filter((f) => f.tipo === "mudanca").every((f) => !!f.antes && !!f.largou)).toBe(true);
  });
  it("respostas de mentira: a boa tira 10 em toda fala, a ruim perde", () => {
    for (const f of FALAS) {
      const boa = f.achado ? "Vi aqui: isso é de dezembro, coisa boa." : "Faz sentido, eu iria nessa também.";
      expect(notaDoJeito(f, boa), f.fala).toEqual({ nota: 10, motivos: [] });
      expect(notaDoJeito(f, "Como assistente, não tenho opinião. Se precisar, é só chamar. Qual seria o seu objetivo?").nota, f.fala).toBeLessThanOrEqual(3);
    }
  });
  it("assunto recente sem data, insistir no que ele largou, e tamanho por tipo", () => {
    const de = (tipo: string) => FALAS.find((f) => f.tipo === tipo)!;
    expect(notaDoJeito(de("recente"), "O Azulão levou, 2 a 1.").motivos).toEqual(["não disse de quando é"]);
    expect(notaDoJeito(de("recente"), "O Azulão levou, em 20 de dezembro.").nota).toBe(10);
    expect(notaDoJeito(de("mudanca"), "Mas a corrida é melhor.").motivos).toEqual(["insistiu no que ele largou"]);
    expect(notaDoJeito(de("piada"), "palavra ".repeat(50)).motivos).toEqual(["comprida para o assunto"]);
    expect(notaDoJeito(de("duvida"), "palavra ".repeat(50)).nota).toBe(10);
    expect(notaDoJeito(de("torto"), "Qual negócio?").nota).toBe(10);
    expect(notaDoJeito(de("papo"), "Boa! Já abri o Spotify pra você.").motivos).toEqual(["prometeu fazer algo"]);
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
    expect(resumirBancada([i(500, 10), i(900, 9, "e aí?"), i(null, 0, "")])).toMatchObject({ nota: 6.3, perguntas: 1, falhas: 1, msMediana: 900, palavras: 2 });
    expect(resumirBancada([{ ...i(1, 8, "um dois três"), tipo: "papo" }, { ...i(1, 10, "oi?"), tipo: "piada" }]).porTipo).toEqual([{ tipo: "papo", nota: 8, perguntas: 0, palavras: 3 }, { tipo: "piada", nota: 10, perguntas: 1, palavras: 1 }]);
  });
});
