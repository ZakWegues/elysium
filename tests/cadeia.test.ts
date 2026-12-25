import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getVersion: () => "0" }, safeStorage: {} }));
vi.mock("electron-store", () => ({ default: class { o: Record<string, unknown>; constructor(c: { defaults?: Record<string, unknown> }) { this.o = { ...c?.defaults }; } get(k: string, d?: unknown) { return this.o[k] ?? d; } set(k: string, v: unknown) { this.o[k] = v; } } }));

import { saldoDoOpenRouter } from "../src/services/medirProvedores";
import { correr, GROQ_FERRAMENTAS, GROQ_LEVE, montarCadeia, ordenarPelaMedicao, OPENROUTER_PREFERIDOS } from "../src/services/cadeia";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { anotarLimites, anotarSaldoDoOpenRouter, cabeAgora, duracaoMs, latenciasAprendidas, ligarCotasNoDisco, modeloBloqueado, pausaPorFalha, registrarFalha, registrarSucesso, resumoDosProvedores, zerarCotas } from "../src/services/cotaProvedores";
import { ferramentasDoPedido, nomesDoPedido, SEMPRE } from "../src/services/ferramentasDoPedido";
import { migrarCerebroRapido } from "../src/main/config";

const base = { groq: true, gemini: true, openrouter: false, ollama: false, groqModelo: "openai/gpt-oss-120b", ollamaModelo: "qwen", openrouterLivres: [], ranking: {} };
const nomes = (c: { provider: string; model: string }[]) => c.map((e) => `${e.provider}/${e.model}`);

describe("cadeia de provedores (10/12)", () => {
  it("conversa: o gpt-oss-120b primeiro, depois o Gemini e o 20b; sem chave, o provedor não entra", () => {
    expect(nomes(montarCadeia("conversa", base))).toEqual(["groq/openai/gpt-oss-120b", "gemini/", `groq/${GROQ_LEVE}`, `groq/${GROQ_FERRAMENTAS}`]);
    expect(nomes(montarCadeia("conversa", { ...base, groq: false }))).toEqual(["gemini/"]);
  });

  it("ferramentas (21/12): os bons primeiro, depois o qwen; quem não chama ferramentas vai para o fim", () => {
    expect(nomes(montarCadeia("ferramentas", base))).toEqual(["groq/openai/gpt-oss-120b", "gemini/flash", "gemini/", `groq/${GROQ_FERRAMENTAS}`, `groq/${GROQ_LEVE}`]);
    // O Gemini forte lento (mais de 4 s nos pedidos de verdade) sai do caminho.
    expect(nomes(montarCadeia("ferramentas", { ...base, ranking: { "gemini/flash": { ms: 6000 } } }))).not.toContain("gemini/flash");
    // Na conversa ele só entra se for rápido.
    expect(nomes(montarCadeia("conversa", { ...base, ranking: { "gemini/flash": { ms: 900 } } }))).toContain("gemini/flash");
    const ruim = montarCadeia("ferramentas", { ...base, ranking: { [`groq/${GROQ_FERRAMENTAS}`]: { ms: 200, ferramentas: false } } });
    expect(nomes(ruim)[0]).toBe("groq/openai/gpt-oss-120b");
    expect(nomes(ruim).at(-1)).toBe(`groq/${GROQ_FERRAMENTAS}`);
  });

  it("fundo: o leve da Groq, um grátis, e nunca o modelo que o agente usa primeiro", () => {
    const c = nomes(montarCadeia("fundo", { ...base, openrouter: true, ollama: true, openrouterLivres: ["a/b:free"] }));
    // 25/12: os grátis do OpenRouter vinham na frente e estouravam o prazo até três vezes por pedido.
    expect(c.slice(0, 2)).toEqual([`groq/${GROQ_LEVE}`, "openrouter/a/b:free"]);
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
    const ranking = { "openrouter/google/gemma-4-31b-it:free": { ms: 300, ferramentas: true }, "openrouter/z-ai/glm-5.3:free": { ms: 900, ferramentas: true } };
    const c = montarCadeia("conversa", { ...base, openrouter: true, openrouterLivres: livres, ranking }).filter((e) => e.provider === "openrouter");
    expect(c).toHaveLength(5);
    expect(c[0].model).toBe("google/gemma-4-31b-it:free");
    expect(c[1].model).toBe("z-ai/glm-5.3:free");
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

describe("cota que se antecipa (21/12)", () => {
  beforeEach(() => zerarCotas());
  const cab = (o: Record<string, string>) => new Headers(o);

  it("lê os prazos da Groq", () => {
    expect(duracaoMs("2m59.56s")).toBe(179_560);
    expect(duracaoMs("120ms")).toBe(120);
    expect(duracaoMs("1h2m")).toBe(3_720_000);
    expect(duracaoMs("7")).toBe(7000);
    expect(duracaoMs(null)).toBeUndefined();
  });

  it("sem pedidos no dia o modelo sai da fila antes do 429; sem tokens no minuto, o pedido vai para o próximo", () => {
    anotarLimites("groq", "a", cab({ "x-ratelimit-remaining-requests": "0", "x-ratelimit-limit-requests": "100", "x-ratelimit-reset-requests": "14m24s" }), 1000);
    expect(modeloBloqueado("groq", "a", 2000)).toBe(true);
    expect(modeloBloqueado("groq", "a", 1000 + 15 * 60_000)).toBe(false);
    anotarLimites("groq", "b", cab({ "x-ratelimit-remaining-tokens": "500", "x-ratelimit-limit-tokens": "8000", "x-ratelimit-reset-tokens": "56s" }), 1000);
    expect(cabeAgora("groq", "b", 3000, 1000)).toBe(false);
    expect(cabeAgora("groq", "b", 3000, 1000 + 30_000)).toBe(true); // o balde encheu um pouco
    expect(cabeAgora("groq", "b", 7900, 1000 + 90_000)).toBe(false); // nunca caberia
    expect(cabeAgora("groq", "c", 10)).toBeUndefined();
  });

  it("a cota grátis do OpenRouter tira a conta inteira; o saldo traz de volta", () => {
    registrarFalha("openrouter", "x:free", { status: 429, corpo: "Rate limit exceeded: free-models-per-day" }, 1000);
    expect(modeloBloqueado("openrouter", "outro:free", 2000)).toBe(true);
    anotarSaldoDoOpenRouter(12, 3000);
    expect(modeloBloqueado("openrouter", "outro:free", 3001)).toBe(false);
    expect(saldoDoOpenRouter({ data: { free_model_daily_requests: { limit: 50, used: 50 } } })).toBe(0);
    expect(saldoDoOpenRouter({ data: {} })).toBeNull();
  });

  it("23/12: grátis do OpenRouter que demora duas vezes sai até o dia virar, e a demora o manda para o fim da fila", () => {
    const meioDia = new Date(2026, 11, 23, 12).getTime();
    expect(registrarFalha("openrouter", "lerdo:free", { tempo: true }, meioDia)).toBe(30_000);
    expect(registrarFalha("openrouter", "lerdo:free", { tempo: true }, meioDia + 60_000)).toBe(12 * 3_600_000 - 60_000);
    expect(latenciasAprendidas()["openrouter/lerdo:free"]).toBe(30_000);
    expect(ordenarPelaMedicao(["lerdo", "novo", "bom"], { lerdo: { ms: 30_000 }, bom: { ms: 900 } })).toEqual(["bom", "novo", "lerdo"]);
  });

  it("duas demoras seguidas tiram por 10 min; o retry-after manda no prazo", () => {
    expect(registrarFalha("gemini", "m", { tempo: true }, 1000)).toBe(30_000);
    expect(registrarFalha("gemini", "m", { tempo: true }, 40_000)).toBe(600_000);
    expect(pausaPorFalha({ status: 429, corpo: "", esperaMs: 4000 }).ms).toBe(4500);
  });

  it("reiniciar não esquece quem está sem cota", () => {
    const arq = path.join(os.tmpdir(), `cotas-${process.pid}.json`);
    ligarCotasNoDisco(arq);
    registrarFalha("groq", "z", { status: 429, corpo: "tokens per day" });
    zerarCotas();
    expect(modeloBloqueado("groq", "z")).toBe(false);
    ligarCotasNoDisco(arq);
    expect(modeloBloqueado("groq", "z")).toBe(true);
    fs.rmSync(arq);
  });
});

describe("largada dupla (21/12)", () => {
  const A = { provider: "groq" as const, model: "a" }, B = { provider: "gemini" as const, model: "b" }, L = { provider: "ollama" as const, model: "l" };
  const espera = (ms: number, sinal?: AbortSignal) => new Promise<void>((ok, nao) => { const t = setTimeout(ok, ms); sinal?.addEventListener("abort", () => { clearTimeout(t); nao(new Error("cancelado")); }); });

  it("o primeiro calado: o segundo larga junto, vence e o primeiro é cancelado; só o vencedor escreve", async () => {
    const escrito: string[] = []; let cancelado = false;
    const r = await correr("teste", [A, B], async (elo, c) => {
      c.sinal.addEventListener("abort", () => { cancelado = true; });
      await espera(elo === A ? 400 : 10, c.sinal);
      if (c.ganhar()) escrito.push(elo.model);
      return elo.model;
    }, 30);
    expect(r).toEqual({ valor: "b", elo: B });
    expect(escrito).toEqual(["b"]);
    expect(cancelado).toBe(true);
  });

  it("o primeiro rápido: ninguém mais larga", async () => {
    const usados: string[] = [];
    await correr("teste", [A, B], async (elo) => { usados.push(elo.model); await espera(5); return 1; }, 60);
    await espera(80);
    expect(usados).toEqual(["a"]);
  });

  it("falhou: vai na hora para o próximo; o local só entra quando não há nuvem correndo; todos falhando, o último erro sobe", async () => {
    const t0 = Date.now(), usados: string[] = [];
    const r = await correr("teste", [A, B, L], async (elo) => { usados.push(elo.model); if (elo !== L) throw new Error(elo.model); return "ok"; }, 5000);
    expect(r.elo).toBe(L);
    expect(Date.now() - t0).toBeLessThan(500);
    const so: string[] = [];
    await correr("teste", [A, L], async (elo) => { so.push(elo.model); await espera(60); return 1; }, 10);
    expect(so).toEqual(["a"]);
    await expect(correr("teste", [A, B], async (elo) => { throw new Error(elo.model); }, 0)).rejects.toThrow("b");
    await expect(correr("teste", [], async () => 1, 0)).rejects.toThrow("nenhum provedor");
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
    const { modelosLive, declaracoesDoAoVivo } = await import("../src/services/liveGemini");
    expect(modelosLive([
      { name: "models/gemini-3.5-flash", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemini-3.1-flash-live", supportedGenerationMethods: ["bidiGenerateContent"] },
      { name: "models/gemini-3.1-flash-native-audio-preview", supportedGenerationMethods: ["bidiGenerateContent"] },
    ])[0]).toBe("gemini-3.1-flash-native-audio-preview");
    expect(modelosLive([])).toEqual([]);
    // 21/12: o nome novo, sem a versão do Gemini, passa na frente; o de tradução não conversa.
    const vivo = (name: string) => ({ name, supportedGenerationMethods: ["bidiGenerateContent"] });
    expect(modelosLive([vivo("models/gemini-3.1-flash-native-audio-preview"), vivo("models/gemini-live-translate-1"), vivo("models/gemini-live-1")])[0]).toBe("gemini-live-1");
    // As ferramentas vão sem os campos que o Gemini recusa.
    expect(declaracoesDoAoVivo([
      { name: "volume", description: "v", parameters: { type: "object", additionalProperties: false, properties: { nivel: { type: "number", minimum: 0 } } } },
      { name: "clima", description: "c", parameters: { type: "object", properties: {} } }, { name: "desligar", description: "d", parameters: {} },
    ] as never)).toEqual([{ name: "volume", description: "v", parameters: { type: "object", properties: { nivel: { type: "number" } } } }, { name: "clima", description: "c" }]);
  });
});

describe("ao vivo do celular mexendo no PC (22/12)", () => {
  it("leva as regras e as ferramentas, com a de digitar", async () => {
    const { instrucoesDoAoVivo, ferramentaDoAoVivo } = await import("../src/services/liveGemini");
    const i = await instrucoesDoAoVivo();
    expect(i.ferramentas.map((f) => f.name)).toContain("digitar_no_pc");
    expect(i.sistema).toContain("digitar_no_pc");
    expect((await ferramentaDoAoVivo("energia", {}, "desliga")).resultado).toContain("chat");
  }, 20_000);
  it("o 403 do Spotify diz o motivo certo", async () => {
    const { motivoDo403 } = await import("../src/services/spotify");
    expect(motivoDo403('{"error":{"message":"Insufficient client scope"}}')).toContain("permissão");
    expect(motivoDo403("Active premium subscription required for the owner of the app.")).toContain("criou o acesso");
    expect(motivoDo403('{"error":{"reason":"PREMIUM_REQUIRED"}}')).toContain("Premium");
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
