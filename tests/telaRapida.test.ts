import { describe, expect, it } from "vitest";
import { gerarGemini, zerarListaGemini } from "../src/services/gemini";
import { primeiroQueServe } from "../src/services/geradorDeTelas";
import { lerDados } from "../src/services/telasProntas";

const em = <T,>(v: T, ms: number) => new Promise<T>((ok) => setTimeout(() => ok(v), ms));

describe("tela pronta sem esperar o provedor engasgado (21/12)", () => {
  it("vale o primeiro que serve; o segundo só entra se o primeiro demorar ou falhar", async () => {
    let chamou = 0;
    const outro = (v: string | null, ms = 5) => () => { chamou++; return em(v, ms); };
    expect(await primeiroQueServe(em("a", 5), outro("b"), 60)).toBe("a");
    expect(chamou).toBe(0);
    expect(await primeiroQueServe(em("a", 200), outro("b"), 20)).toBe("b");
    expect(await primeiroQueServe(em(null, 5), outro("b"), 5000)).toBe("b");
    expect(await primeiroQueServe(Promise.reject(new Error("x")), outro(null), 5000)).toBeNull();
    expect(await primeiroQueServe(em("a", 40), outro(null), 5)).toBe("a");
  });
  it("número escrito como texto não gasta outra volta", () => {
    const r = lerDados("roteiro", JSON.stringify({ titulo: "Curitiba", cidade: "Curitiba", paradas: [
      { lugar: "Jardim Botânico", descricao: "Passeio", custo: "Grátis" }, { lugar: "Trem", descricao: "Morretes", custo: "R$ 1.250,50" }, { lugar: "Museu", descricao: "Niemeyer", custo: "R$ 60" }] }));
    expect(r.ok ? r.dados.paradas.map((p) => p.custo) : r.erro).toEqual([0, 1250.5, 60]);
    expect(lerDados("roteiro", JSON.stringify({ titulo: "X", cidade: "Y", paradas: [{ lugar: "A", descricao: "B", custo: "a combinar" }] })).ok).toBe(false);
  });
  it("modelo do Gemini que travou ou deu 503 vai para o fim na próxima vez", async () => {
    const pedidos: string[] = [];
    const busca = (async (url: string) => {
      if (/\/models\?/.test(url)) return new Response(JSON.stringify({ models: ["gemini-3.8-flash", "gemini-3.7-flash"].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ["generateContent"] })) }));
      const m = /models\/([^:]+):/.exec(url)![1];
      pedidos.push(m);
      return pedidos.length === 1 ? new Response("", { status: 503 }) : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }));
    }) as unknown as typeof fetch;
    zerarListaGemini();
    const p = { mensagens: [{ papel: "user" as const, texto: "oi" }] };
    expect((await gerarGemini(p, busca, "chave-de-teste"))?.texto).toBe("ok");
    await gerarGemini(p, busca, "chave-de-teste");
    expect(pedidos[2]).toBe(pedidos[1]);
    expect(pedidos[0]).not.toBe(pedidos[1]);
    zerarListaGemini();
  });
});
