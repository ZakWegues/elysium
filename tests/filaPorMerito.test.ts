import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const chaves = { groq: "g", gemini: "", openrouter: "o" };
vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getVersion: () => "0" }, safeStorage: {} }));
vi.mock("electron-store", () => ({ default: class { o: Record<string, unknown>; constructor(c: { defaults?: Record<string, unknown> }) { this.o = { ...c?.defaults }; } get(k: string, d?: unknown) { return this.o[k] ?? d; } set(k: string, v: unknown) { this.o[k] = v; } } }));
vi.mock("../src/main/config", () => ({
  getConfig: () => ({ ollamaReserva: false, brainModel: "openai/gpt-oss-120b", ollamaChatModel: "qwen", sttModel: "whisper-large-v3-turbo" }),
  getApiKey: () => chaves.groq,
  getGeminiKey: () => chaves.gemini,
  getOpenRouterKey: () => chaves.openrouter,
  marcarModeloMorto: () => {},
}));
const { callChat, erroDoJson } = await import("../src/services/llm");
const { elosLivres, GROQ_FERRAMENTAS, montarCadeia, naCadeia } = await import("../src/services/cadeia");
const { transcribe } = await import("../src/services/stt");
const { consultaDaConversa } = await import("../src/services/pesquisa");
const { medirProvedores } = await import("../src/services/medirProvedores");
const cotas = await import("../src/services/cotaProvedores");
const { modeloBloqueado, registrarFalha, registrarSucesso, latenciasAprendidas, zerarCotas } = cotas;
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

type Corpo = { model: string; messages: { role: string; content: string }[]; max_tokens: number; reasoning_effort?: string };
const pedidos: Corpo[] = [];
const texto = (content: string | null, finish_reason = "stop", headers?: Headers) => new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason }] }), { headers });
/** Responde pelo modelo; o que não estiver na lista fica com "ok". */
function rede(porModelo: (c: Corpo, sinal: AbortSignal) => Response | undefined): void {
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const c = JSON.parse(String(init.body)) as Corpo;
    pedidos.push(c);
    return porModelo(c, init.signal!) ?? texto("ok");
  });
}
/** O OpenRouter de verdade: 200 na hora, e o texto só vem depois (ou nunca). */
const mudoDepoisDo200 = (sinal: AbortSignal) => new Response(new ReadableStream({ start(c) { sinal.addEventListener("abort", () => c.error(sinal.reason)); } }));
const OR = "nvidia/nemotron-3.5-lightning:free";
const direto = { provider: "openrouter" as const, model: OR, messages: [{ role: "user" as const, content: "oi" }], temperature: 0, maxTokens: 100, timeoutMs: 30 };
const fundo = { ...direto, provider: "groq" as const, model: "openai/gpt-oss-120b", fundo: true, timeoutMs: 1000 };

beforeEach(() => { zerarCotas(); pedidos.length = 0; chaves.gemini = ""; chaves.groq = "g"; chaves.openrouter = "o"; vi.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("quem falha descansa cada vez mais (25/12)", () => {
  it("o prazo que vence depois do 200 conta como demora, não como acerto", async () => {
    rede((_c, s) => mudoDepoisDo200(s));
    await expect(callChat(direto)).rejects.toThrow();
    expect(modeloBloqueado("openrouter", OR)).toBe(true);
    expect(latenciasAprendidas()[`openrouter/${OR}`]).toBe(30_000);
  });

  it("erro dentro de um 200 também é falha do modelo", async () => {
    rede(() => new Response(JSON.stringify({ error: { code: 502, message: "Provider returned error" } })));
    await expect(callChat(direto)).rejects.toThrow(/502/);
    expect(modeloBloqueado("openrouter", OR)).toBe(true);
  });

  it("o descanso cresce, sobrevive ao reinício e zera no acerto", () => {
    const min = 60_000, dia = 24 * 60 * min, meioDia = new Date(2026, 11, 23, 12).getTime();
    const arq = path.join(os.tmpdir(), `merito-${process.pid}.json`);
    cotas.ligarCotasNoDisco(arq, meioDia);
    expect(registrarFalha("groq", "m", { tempo: true }, meioDia)).toBe(30_000);
    expect(registrarFalha("groq", "m", { tempo: true }, meioDia + min)).toBe(10 * min);
    // Quem atende a conversa volta logo: a demora nunca passa de 10 min.
    expect(registrarFalha("groq", "m", { tempo: true }, meioDia + 20 * min)).toBe(10 * min);
    expect(registrarFalha("groq", "s", { status: 503 }, meioDia)).toBe(30_000);
    expect(registrarFalha("groq", "s", { status: 503 }, meioDia + min)).toBe(2 * min);
    expect(registrarFalha("groq", "s", { status: 503 }, meioDia + 20 * min)).toBe(6 * min);
    registrarFalha("openrouter", "x:free", { tempo: true }, meioDia);
    expect(registrarFalha("openrouter", "x:free", { tempo: true }, meioDia + min)).toBe(dia / 2 - min);
    zerarCotas();
    cotas.ligarCotasNoDisco(arq, meioDia + dia);
    // No dia seguinte ele tem uma chance só: errou de novo, fica fora mais um dia.
    expect(registrarFalha("openrouter", "x:free", { tempo: true }, meioDia + dia)).toBe(dia / 2 + dia);
    registrarSucesso("openrouter", "x:free", meioDia + 3 * dia);
    expect(registrarFalha("openrouter", "x:free", { tempo: true }, meioDia + 3 * dia)).toBe(30_000);
    zerarCotas();
    fs.rmSync(arq);
  });

  it("\"Provider returned error\" repetido no OpenRouter tira o modelo; sem internet não é culpa dele", () => {
    const f = { status: 400, corpo: '{"error":{"message":"Provider returned error"}}' };
    expect(registrarFalha("openrouter", "u:free", f, 1000)).toBe(0);
    expect(registrarFalha("openrouter", "u:free", f, 2000)).toBe(10 * 60_000);
    expect(registrarFalha("groq", "m", { status: 400, corpo: "Failed to validate JSON" }, 1000)).toBe(0);
    expect(registrarFalha("groq", "m", { status: 400, corpo: "Failed to validate JSON" }, 2000)).toBe(0);
    for (let i = 0; i < 4; i++) expect(registrarFalha("groq", "n", { rede: true }, 1000 + i * 60_000)).toBe(30_000);
  });

  it("duas falhas ao mesmo tempo contam uma vez", () => {
    expect(registrarFalha("gemini", "l", { status: 503 }, 1000)).toBe(30_000);
    expect(registrarFalha("gemini", "l", { status: 503 }, 1200)).toBe(30_000);
    expect(registrarFalha("gemini", "l", { status: 503 }, 40_000)).toBe(2 * 60_000);
  });

  it("um dia sem tropeço zera a conta", () => {
    const dia = 24 * 60 * 60_000;
    registrarFalha("groq", "m", { tempo: true }, 1000);
    expect(registrarFalha("groq", "m", { tempo: true }, 1000 + 2 * dia)).toBe(30_000);
    expect(registrarFalha("groq", "m", { tempo: true }, 1000 + 2 * dia + 60_000)).toBe(10 * 60_000);
  });

  it("o bloqueio lido do disco vale no máximo 7 dias, e arquivo estragado não derruba", () => {
    const arq = path.join(os.tmpdir(), `merito-lido-${process.pid}.json`), dia = 24 * 60 * 60_000;
    fs.writeFileSync(arq, JSON.stringify({ bloqueios: [["groq/x", { ate: 99_999_999_999_999, motivo: "m" }]], tropecos: [["groq/m", null], ["groq/n", 5]] }));
    cotas.ligarCotasNoDisco(arq, 1000);
    expect(modeloBloqueado("groq", "x", 1000 + 6 * dia)).toBe(true);
    expect(modeloBloqueado("groq", "x", 1000 + 7 * dia)).toBe(false);
    expect(registrarFalha("groq", "m", { tempo: true }, 1000)).toBe(30_000);
    expect(registrarFalha("groq", "n", { tempo: true }, 1000)).toBe(30_000);
    zerarCotas();
    fs.rmSync(arq);
  });

  it("a transcrição que dá certo zera o tropeço, sem virar \"o último modelo\"", async () => {
    registrarSucesso("groq", "da-conversa");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ text: "abre o bloco de notas" })));
    registrarFalha("groq", "whisper-large-v3-turbo", { tempo: true }, Date.now() - 60_000);
    expect(await transcribe(new Uint8Array(5000), [])).toBe("abre o bloco de notas");
    expect(cotas.resumoDosProvedores().ultimo?.modelo).toBe("groq/da-conversa");
    expect(registrarFalha("groq", "whisper-large-v3-turbo", { tempo: true })).toBe(30_000);
  });

  it("vazio porque o teto acabou não é culpa do modelo; vazio à toa é", async () => {
    rede(() => texto("", "length"));
    for (let i = 0; i < 3; i++) await callChat({ ...direto, provider: "groq", model: "openai/gpt-oss-20b" });
    expect(modeloBloqueado("groq", "openai/gpt-oss-20b")).toBe(false);
    rede(() => texto(""));
    for (let i = 0; i < 2; i++) await callChat({ ...direto, provider: "groq", model: "openai/gpt-oss-20b" });
    expect(modeloBloqueado("groq", "openai/gpt-oss-20b")).toBe(true);
  });

  it("a consulta da pesquisa tem espaço para o modelo pensar", async () => {
    rede(() => texto("preço do console novo"));
    expect(await consultaDaConversa("quanto custa isso", "o console novo saiu")).toBe("preço do console novo");
    expect(pedidos[0].model).toBe("openai/gpt-oss-20b");
    expect(pedidos[0].max_tokens).toBeGreaterThanOrEqual(1000);
  });
});

describe("resposta em pedaços (25/12)", () => {
  const emPedacos = { ...direto, onToken: () => {} };
  const corrente = (linha: string, cadaMs = 10) => { let id: NodeJS.Timeout; return new Response(new ReadableStream({ start(c) { id = setInterval(() => c.enqueue(new TextEncoder().encode(linha)), cadaMs); }, cancel() { clearInterval(id); } })); };

  it("calado até o prazo conta como demora", async () => {
    rede(() => new Response(new ReadableStream({ start() {} })));
    await expect(callChat(emPedacos)).rejects.toThrow();
    expect(latenciasAprendidas()[`openrouter/${OR}`]).toBe(30_000);
  });

  it("aviso de \"ainda processando\" não segura o prazo; linha de dados segura", async () => {
    rede(() => corrente(": OPENROUTER PROCESSING\n\n"));
    await expect(callChat(emPedacos)).rejects.toThrow();
    zerarCotas();
    let n = 0;
    rede(() => { let id: NodeJS.Timeout; return new Response(new ReadableStream({ start(c) { id = setInterval(() => { n++; c.enqueue(new TextEncoder().encode(n < 8 ? 'data: {"choices":[{"delta":{}}]}\n\n' : 'data: {"choices":[{"delta":{"content":"oi"}}]}\n\n')); if (n === 8) { clearInterval(id); c.close(); } }, 10); } })); });
    expect(await callChat(emPedacos)).toBe("oi");
  }, 3000);
});

describe("todos de castigo (25/12)", () => {
  const conversa = () => naCadeia("conversa", (e) => callChat({ ...direto, provider: e.provider, model: e.model }));
  const LISTA = () => new Response(JSON.stringify({ models: ["gemini-3.5-flash", "gemini-3.5-flash-lite"].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ["generateContent"] })) }));
  const GROQS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b", GROQ_FERRAMENTAS];
  /** Tropeça duas vezes: o descanso de 10 min começa em `ha` ms atrás. */
  const castigar = (p: string, m: string, ha: number) => { registrarFalha(p, m, { tempo: true }, Date.now() - ha - 60_000); registrarFalha(p, m, { tempo: true }, Date.now() - ha); };
  beforeEach(() => { chaves.openrouter = ""; });

  it("por demora: a conversa vai em quem volta primeiro, e o acerto o traz de volta", async () => {
    GROQS.forEach((m, i) => castigar("groq", m, i === 1 ? 5 * 60_000 : 0));
    rede(() => texto("oi"));
    expect((await conversa()).elo.model).toBe("openai/gpt-oss-20b");
    expect(modeloBloqueado("groq", "openai/gpt-oss-20b")).toBe(false);
  });

  it("vale para o Gemini, que se escolhe na hora", async () => {
    chaves.groq = ""; chaves.gemini = "k";
    castigar("gemini", "gemini-3.5-flash-lite", 0);
    vi.stubGlobal("fetch", async (u: string) => (String(u).includes("pageSize") ? LISTA() : texto("oi")));
    expect((await conversa()).valor).toBe("oi");
  });

  it("por cota ninguém insiste, e o fundo também não", async () => {
    for (const m of GROQS) registrarFalha("groq", m, { status: 429, corpo: "tokens per day" });
    rede(() => texto("oi"));
    await expect(conversa()).rejects.toThrow(/nenhum provedor/);
    zerarCotas();
    for (const m of GROQS) castigar("groq", m, 0);
    await expect(callChat(fundo)).rejects.toThrow(/nenhum provedor/);
    expect(pedidos).toHaveLength(0);
  });
});

describe("JSON inválido (25/12)", () => {
  const json = { ...direto, provider: "groq" as const, model: "openai/gpt-oss-20b", json: true, timeoutMs: 1000 };
  const recusa = () => new Response(JSON.stringify({ error: { message: "Failed to validate JSON. Please adjust your prompt.", code: "json_validate_failed" } }), { status: 400 });

  it("a régua aceita cercas e texto em volta", () => {
    expect(erroDoJson('{"a":1}')).toBeNull();
    expect(erroDoJson('```json\n{"a":[1,2]}\n```')).toBeNull();
    expect(erroDoJson('{"a":[1,')).not.toBeNull();
    expect(erroDoJson("")).not.toBeNull();
  });

  it("o 400 da Groq pede de novo uma vez, dizendo o erro e com mais espaço", async () => {
    rede(() => (pedidos.length === 1 ? recusa() : texto('{"fatos":[]}')));
    expect(await callChat(json)).toBe('{"fatos":[]}');
    expect(pedidos).toHaveLength(2);
    expect(pedidos[1].messages.at(-1)!.content).toMatch(/JSON/);
    expect(pedidos[1].max_tokens).toBeGreaterThan(pedidos[0].max_tokens);
  });

  it("no fundo, errou duas vezes: troca de modelo", async () => {
    rede((c) => (c.model === "openai/gpt-oss-20b" ? texto('{"fatos":["cort') : texto('{"fatos":[]}')));
    expect(await callChat({ ...fundo, json: true })).toBe('{"fatos":[]}');
    expect(pedidos.map((p) => p.model.includes(":free"))).toEqual([false, false, true]);
  });

  it("o que não cabe no minuto não é repetido: erro na hora, e a fila troca", async () => {
    const h = new Headers({ "x-ratelimit-remaining-requests": "90", "x-ratelimit-limit-requests": "100", "x-ratelimit-reset-requests": "2h", "x-ratelimit-remaining-tokens": "2000", "x-ratelimit-limit-tokens": "8000", "x-ratelimit-reset-tokens": "45s" });
    rede(() => texto('{"a":[', "length", h));
    await expect(callChat({ ...json, maxTokens: 1500 })).rejects.toThrow(/não cabe/);
    expect(pedidos).toHaveLength(1);
  });

  it("torto não conta como acerto, e torto duas vezes é falha: na segunda tarefa o modelo descansa", async () => {
    for (const ruim of [() => texto('{"a":['), recusa]) {
      zerarCotas();
      rede(ruim);
      for (let i = 0; i < 2; i++) await expect(callChat(json)).rejects.toThrow();
      expect(modeloBloqueado("groq", json.model)).toBe(true);
      expect(cotas.resumoDosProvedores().usos.groq).toEqual({ ok: 0, falhas: 4 });
    }
  });

  it("torto uma vez e certo na outra: é acerto", async () => {
    rede(() => texto(pedidos.length % 2 ? '{"a":[' : '{"a":1}'));
    for (let i = 0; i < 3; i++) expect(await callChat(json)).toBe('{"a":1}');
    expect(modeloBloqueado("groq", json.model)).toBe(false);
    expect(cotas.resumoDosProvedores().usos.groq.ok).toBe(3);
  });

  it("outro 400 não é repetido", async () => {
    rede(() => new Response('{"error":{"message":"context too long"}}', { status: 400 }));
    await expect(callChat(json)).rejects.toThrow(/context too long/);
    expect(pedidos).toHaveLength(1);
  });

  it("o gpt-oss ganha espaço para pensar além do teto pedido, e no fundo pensa pouco", async () => {
    rede(() => texto('{"a":1}'));
    await callChat({ ...fundo, json: true, maxTokens: 200 });
    expect(pedidos[0].model).toBe("openai/gpt-oss-20b");
    expect(pedidos[0].max_tokens).toBeGreaterThanOrEqual(800);
    expect(pedidos[0].reasoning_effort).toBe("low");
  });
});

describe("o fundo não atrapalha a conversa (25/12)", () => {
  const limites = (restam: number, tokens: number) => new Headers({ "x-ratelimit-remaining-requests": String(restam), "x-ratelimit-limit-requests": "100", "x-ratelimit-reset-requests": "20h", "x-ratelimit-remaining-tokens": String(tokens), "x-ratelimit-limit-tokens": "8000", "x-ratelimit-reset-tokens": "58s" });

  it("ordem: o leve da Groq, um grátis só, o Flash-Lite, e nunca o principal", () => {
    const c = montarCadeia("fundo", { groq: true, gemini: true, openrouter: true, ollama: true, groqModelo: "openai/gpt-oss-120b", ollamaModelo: "q", openrouterLivres: ["a:free", "b:free"], ranking: { "openrouter/a:free": { ms: 30_000 } } });
    expect(c.map((e) => e.model)).toEqual(["openai/gpt-oss-20b", "b:free", "", "a:free", "q"]);
  });

  it("o toolcall só responde com ferramenta: fica fora da conversa e do fundo", () => {
    const d = { groq: false, gemini: false, openrouter: true, ollama: false, groqModelo: "x", ollamaModelo: "q", openrouterLivres: ["scaledown/toolcall:free", "b:free"], ranking: {} };
    expect(montarCadeia("fundo", d).map((e) => e.model)).toEqual(["b:free"]);
    expect(montarCadeia("conversa", d).map((e) => e.model)).toEqual(["b:free"]);
    expect(montarCadeia("ferramentas", d).map((e) => e.model)).toContain("scaledown/toolcall:free");
  });

  it("com menos de 40% dos pedidos do dia, o modelo leve fica para ele", () => {
    cotas.anotarLimites("groq", "openai/gpt-oss-20b", limites(30, 8000));
    expect(elosLivres("fundo").some((e) => e.provider === "groq")).toBe(false);
    expect(elosLivres("conversa").some((e) => e.model === "openai/gpt-oss-20b")).toBe(true);
  });

  it("sem reserva livre o fundo desiste, em vez de gastar o principal", async () => {
    chaves.openrouter = "";
    registrarFalha("groq", "openai/gpt-oss-20b", { status: 429, corpo: "per minute" });
    rede(() => undefined);
    await expect(callChat(fundo)).rejects.toThrow(/nenhum provedor/);
    expect(pedidos).toHaveLength(0);
  });

  it("o que não cabe no minuto nem é mandado", async () => {
    cotas.anotarLimites("groq", "openai/gpt-oss-20b", limites(90, 300));
    rede(() => undefined);
    await callChat(fundo);
    expect(pedidos.map((p) => p.model)).not.toContain("openai/gpt-oss-20b");
  });

  it("resposta vazia não vale: tenta o próximo", async () => {
    rede((c) => (c.model === "openai/gpt-oss-20b" ? texto(null) : texto("Dia tranquilo.")));
    expect(await callChat(fundo)).toBe("Dia tranquilo.");
  });

  it("espera o pedido dele terminar", async () => {
    const ordem: string[] = [];
    let soltar!: () => void;
    const dele = naCadeia("conversa", () => new Promise<number>((ok) => { soltar = () => { ordem.push("dele"); ok(1); }; }));
    await new Promise((r) => setTimeout(r, 5));
    const deFundo = naCadeia("fundo", async () => { ordem.push("fundo"); return 1; });
    await new Promise((r) => setTimeout(r, 50));
    expect(ordem).toEqual([]);
    soltar();
    await Promise.all([dele, deFundo]);
    expect(ordem).toEqual(["dele", "fundo"]);
  });
});

describe("a medição (25/12)", () => {
  it("o toolcall não recebe conversa: vale o tempo da ferramenta", async () => {
    chaves.groq = "";
    vi.spyOn(console, "log").mockImplementation(() => {});
    const so = "scaledown/toolcall:free";
    const comTools: boolean[] = [];
    vi.stubGlobal("fetch", async (u: string, i?: RequestInit) => {
      if (String(u).endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: so, supported_parameters: ["tools"] }] }));
      comTools.push(!!JSON.parse(String(i!.body)).tools);
      return new Response(JSON.stringify({ choices: [{ message: { content: "", tool_calls: [{ id: "1", function: { name: "hora_em", arguments: "{}" } }] } }] }));
    });
    expect(await medirProvedores({ comOpenRouter: true, soOpenRouter: true })).toEqual([{ elo: `openrouter/${so}`, ms: expect.any(Number), ferramentas: true }]);
    expect(comTools).toEqual([true]);
  });
});
