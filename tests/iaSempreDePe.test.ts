import { describe, expect, it } from "vitest";
import { escolherModeloLocal } from "../src/services/modeloLocal";
import { ateViradaUtc, pausaPorFalha } from "../src/services/cotaProvedores";

// 15/12: o modelo local nunca respondia (guardado um que não existia) e o OpenRouter gastava a cota
// grátis do dia no fundo antes das 10 h.

describe("modelo local que existe", () => {
  const instalados = ["qwen3-vl:2b", "qwen3.5-heretic:4b", "qwen3.5:9b"];
  it("o pedido, se estiver instalado", () => {
    expect(escolherModeloLocal("qwen3.5:9b", instalados)).toBe("qwen3.5:9b");
    expect(escolherModeloLocal("qwen3.5-heretic:4b", instalados)).toBe("qwen3.5-heretic:4b");
  });
  it("senão o 9B, nunca o de visão", () => {
    expect(escolherModeloLocal("qwen3.5:4b", instalados)).toBe("qwen3.5:9b");
    expect(escolherModeloLocal("llama3.1:8b", ["qwen3-vl:2b", "qwen3.5-heretic:4b"])).toBe("qwen3.5-heretic:4b");
    expect(escolherModeloLocal("x", ["qwen3-vl:2b", "nomic-embed-text:latest"])).toBe("x");
  });
  it("lista vazia (Ollama fora) fica com o pedido", () => {
    expect(escolherModeloLocal("qwen3.5:9b", [])).toBe("qwen3.5:9b");
  });
  it(":latest conta como o mesmo", () => {
    expect(escolherModeloLocal("meu", ["meu:latest"])).toBe("meu");
  });
});

describe("cota grátis do OpenRouter", () => {
  const agora = Date.UTC(2026, 11, 15, 13, 8); // 10:08 em Brasília
  it("free-models-per-day fica fora até a virada em UTC", () => {
    const p = pausaPorFalha({ status: 429, corpo: '{"error":{"message":"Rate limit exceeded: free-models-per-day. Add 10 credits"}}' }, agora);
    expect(p.ms).toBe(ateViradaUtc(agora));
    expect(p.ms).toBe((24 - 13) * 3600_000 - 8 * 60_000);
  });
  it("perto da virada, ao menos 1 h", () => {
    const quase = Date.UTC(2026, 11, 15, 23, 50);
    expect(pausaPorFalha({ status: 429, corpo: "free-models-per-day" }, quase).ms).toBe(3600_000);
  });
  it("limite por minuto da Groq continua curto", () => {
    expect(pausaPorFalha({ status: 429, corpo: "tokens per minute (TPM): Limit 7000" }, agora).ms).toBe(65_000);
  });
});
