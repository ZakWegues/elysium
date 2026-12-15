import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp" }, safeStorage: {} }));
vi.mock("electron-store", () => ({ default: class { o: Record<string, unknown>; constructor(c: { defaults?: Record<string, unknown> }) { this.o = { ...c?.defaults }; } get(k: string, d?: unknown) { return this.o[k] ?? d; } set(k: string, v: unknown) { this.o[k] = v; } } }));

import { GROQ_FERRAMENTAS, GROQ_LEVE, montarCadeia, ordenarPelaMedicao, OPENROUTER_PREFERIDOS } from "../src/services/cadeia";
import { modeloBloqueado, pausaPorFalha, registrarFalha, registrarSucesso, resumoDosProvedores, zerarCotas } from "../src/services/cotaProvedores";
import { ferramentasDoPedido, nomesDoPedido, SEMPRE } from "../src/services/ferramentasDoPedido";
import { migrarCerebroRapido } from "../src/main/config";

const base = { groq: true, gemini: true, openrouter: false, ollama: false, groqModelo: "openai/gpt-oss-120b", ollamaModelo: "qwen", openrouterLivres: [], ranking: {} };
const nomes = (c: { provider: string; model: string }[]) => c.map((e) => `${e.provider}/${e.model}`);

describe("cadeia de provedores (10/12)", () => {
  it("conversa: o gpt-oss-120b primeiro, depois o Gemini e o 20b; sem chave, o provedor não entra", () => {
    expect(nomes(montarCadeia("conversa", base))).toEqual(["groq/openai/gpt-oss-120b", "gemini/", `groq/${GROQ_LEVE}`, `groq/${GROQ_FERRAMENTAS}`]);
    expect(nomes(montarCadeia("conversa", { ...base, groq: false }))).toEqual(["gemini/"]);
  });

  it("ferramentas: o modelo de cota própria da Groq vai na frente, a menos que a medição diga que ele não chama ferramentas", () => {
    expect(nomes(montarCadeia("ferramentas", base))[0]).toBe(`groq/${GROQ_FERRAMENTAS}`);
    const ruim = montarCadeia("ferramentas", { ...base, ranking: { [`groq/${GROQ_FERRAMENTAS}`]: { ms: 200, ferramentas: false } } });
    expect(nomes(ruim)[0]).toBe("groq/openai/gpt-oss-120b");
    expect(nomes(ruim).at(-1)).toBe(`groq/${GROQ_FERRAMENTAS}`);
  });

  it("fundo: as reservas primeiro e nunca o modelo que o agente usa primeiro", () => {
    const c = nomes(montarCadeia("fundo", { ...base, openrouter: true, ollama: true, openrouterLivres: ["a/b:free"] }));
    expect(c[0]).toBe("openrouter/a/b:free");
    expect(c).not.toContain(`groq/${GROQ_FERRAMENTAS}`);
    expect(c).not.toContain("groq/openai/gpt-oss-120b");
    expect(c.at(-1)).toBe("ollama/qwen");
  });

  it("o Gemini só passa a Groq na frente se for muito mais rápido", () => {
    const parecido = { "groq/openai/gpt-oss-120b": { ms: 400 }, "gemini/": { ms: 300 } };
    expect(nomes(montarCadeia("conversa", { ...base, ranking: parecido }))[0]).toBe("groq/openai/gpt-oss-120b");
    const muito = { "groq/openai/gpt-oss-120b": { ms: 1000 }, "gemini/": { ms: 300 } };
    expect(nomes(montarCadeia("conversa", { ...base, ranking: muito }))[0]).toBe("gemini/");
  });

  it("OpenRouter: os grátis da lista viva, ordenados pela medição, até 5", () => {
    const livres = [...OPENROUTER_PREFERIDOS, "outro/modelo:free"];
    const ranking = { "openrouter/google/gemma-4-31b-it:free": { ms: 300, ferramentas: true }, "openrouter/meta/muse-ember-1.1:free": { ms: 900, ferramentas: true } };
    const c = montarCadeia("conversa", { ...base, openrouter: true, openrouterLivres: livres, ranking }).filter((e) => e.provider === "openrouter");
    expect(c).toHaveLength(5);
    expect(c[0].model).toBe("google/gemma-4-31b-it:free");
    expect(c[1].model).toBe("meta/muse-ember-1.1:free");
  });

  it("ordenarPelaMedicao: medidos primeiro, depois os não medidos, e os sem ferramentas por último quando precisa", () => {
    expect(ordenarPelaMedicao(["a", "b", "c"], { c: { ms: 10 }, b: { ms: 50, ferramentas: false } }, true)).toEqual(["c", "a", "b"]);
  });
});

describe("cota dos provedores (10/12)", () => {
  beforeEach(() => zerarCotas());

  it("429 por minuto fica fora ~1 min; do dia, 1 h; chave recusada, horas", () => {
    expect(pausaPorFalha({ status: 429, corpo: "Rate limit reached for model `openai/gpt-oss-120b` ... on tokens per minute (TPM): Limit 8000" }).ms).toBe(65_000);
    expect(pausaPorFalha({ status: 429, corpo: '"quotaId": "GenerateRequestsPerMinutePerProjectPerModel-FreeTier"' }).ms).toBe(65_000);
    expect(pausaPorFalha({ status: 429, corpo: '"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"' }).ms).toBe(60 * 60_000);
    expect(pausaPorFalha({ status: 401 }).motivo).toBe("chave recusada");
    expect(pausaPorFalha({ status: 400 }).ms).toBe(0);
  });

  it("registra, bloqueia e libera no sucesso", () => {
    registrarFalha("groq", "m", { status: 429, corpo: "per minute" }, 1000);
    expect(modeloBloqueado("groq", "m", 2000)).toBe(true);
    expect(modeloBloqueado("groq", "m", 1000 + 66_000)).toBe(false);
    registrarSucesso("groq", "m", 3000);
    expect(modeloBloqueado("groq", "m", 3001)).toBe(false);
    expect(resumoDosProvedores(3001).usos.groq).toEqual({ ok: 1, falhas: 1 });
  });
});

describe("ferramentas do pedido (10/12)", () => {
  const todas = [...SEMPRE, "energia", "organizar_janelas", "treino_de_hoje", "mandar_arquivo_para_o_celular", "acompanhar"].map((name) => ({ name, description: "", parameters: {} }));

  it("sempre as básicas; os grupos só quando o assunto aparece", () => {
    expect([...nomesDoPedido("oi, tudo bem?")].sort()).toEqual([...SEMPRE].sort());
    expect(nomesDoPedido("desliga o pc daqui a pouco").has("energia")).toBe(true);
    expect(nomesDoPedido("bota o chrome e o vscode lado a lado").has("organizar_janelas")).toBe(true);
    expect(nomesDoPedido("qual o treino de hoje?").has("treino_de_hoje")).toBe(true);
    expect(nomesDoPedido("me avisa quando a placa de vídeo baixar de 2000").has("acompanhar")).toBe(true);
  });

  it("a fala anterior conta (continuação)", () => {
    expect(nomesDoPedido("e esse também", "manda o arquivo pro celular").has("mandar_arquivo_para_o_celular")).toBe(true);
  });

  it("filtra o catálogo na ordem original e muito menor que o total", () => {
    const f = ferramentasDoPedido(todas, "oi");
    expect(f.map((x) => x.name)).toEqual(todas.filter((t) => SEMPRE.includes(t.name)).map((t) => t.name));
  });
});

describe("migração para o cérebro rápido (10/12)", () => {
  it("uma vez só, e quem escolher o Hermes depois continua nele", () => {
    expect(migrarCerebroRapido({ cerebro: "hermes" })).toEqual({ cerebroRapidoAplicado: true, cerebro: "elysium" });
    expect(migrarCerebroRapido({ cerebro: "hermes", cerebroRapidoAplicado: true })).toBeNull();
  });
});

describe("vigia com intervalo (acompanhar, 10/12)", () => {
  it("a resposta diz de quanto em quanto ela confere", async () => {
    const { criarVigia } = await import("../src/services/vigias");
    expect(criarVigia({ tipo: "web", alvo: "preço da placa abaixo de 2000", intervaloMs: 2 * 3_600_000 }, "x")).toContain("a cada 2 h");
    expect(criarVigia({ tipo: "web", alvo: "saiu o trailer" }, "x")).toContain("a cada 4 h");
  });
});

describe("modelo do Gemini Live no PC (10/12)", () => {
  it("só os de bidiGenerateContent, o mais novo e de áudio nativo", async () => {
    const { escolherModeloLive } = await import("../src/services/liveGemini");
    expect(escolherModeloLive([
      { name: "models/gemini-3.5-flash", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemini-3.1-flash-live", supportedGenerationMethods: ["bidiGenerateContent"] },
      { name: "models/gemini-3.1-flash-native-audio-preview", supportedGenerationMethods: ["bidiGenerateContent"] },
    ])).toBe("gemini-3.1-flash-native-audio-preview");
    expect(escolherModeloLive([])).toBeNull();
  });
});

describe("limite por minuto da Groq (14/12: o 413 do qwen)", async () => {
  const { cabeNoLimite, estimarTokens } = await import("../src/services/cadeia");
  it("pedido maior que o limite pula o elo; fora da Groq não tem limite", () => {
    expect(cabeNoLimite({ provider: "groq", model: "qwen/qwen3.8-27b" }, 7322)).toBe(false);
    expect(cabeNoLimite({ provider: "groq", model: "qwen/qwen3.8-27b" }, 3000)).toBe(true);
    expect(cabeNoLimite({ provider: "gemini", model: "" }, 50_000)).toBe(true);
    expect(estimarTokens("a".repeat(350), [{ x: 1 }])).toBe(103);
  });
});
