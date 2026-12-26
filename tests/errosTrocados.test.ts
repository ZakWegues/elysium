import { beforeEach, describe, expect, it, vi } from "vitest";

/** "Não entendi o áudio" sem internet, "sem conexão" quando o áudio é que veio torto: cada falha com o motivo dela. */
const v = vi.hoisted(() => ({ groq: "gsk_x", gemini: "" }));
vi.mock("../src/main/config", async (original) => ({ ...(await original<object>()), getApiKey: () => v.groq, getGeminiKey: () => v.gemini }));
vi.mock("../src/services/cotaProvedores", async (original) => ({ ...(await original<object>()), modeloBloqueado: () => false }));

const { transcribe } = await import("../src/services/stt");
const { apiKeyError, falaDaFalha, falaDoErro, networkError } = await import("../src/services/errors");
const { executarFerramenta, FERRAMENTAS } = await import("../src/services/ferramentas");

const audio = new Uint8Array(4096).fill(7);
const fala = async () => falaDoErro(await transcribe(audio).then((t) => new Error(`transcreveu: ${t}`), (e) => e));
const responde = (r: () => Response | Promise<Response>) => vi.stubGlobal("fetch", vi.fn(async () => r()));

beforeEach(() => { v.groq = "gsk_x"; v.gemini = ""; vi.unstubAllGlobals(); vi.spyOn(console, "error").mockImplementation(() => {}); vi.spyOn(console, "warn").mockImplementation(() => {}); });

describe("a fala de cada falha", () => {
  it("ouvir: internet, áudio torto, limite, serviço fora e chave, cada um o seu", async () => {
    responde(() => { throw new TypeError("fetch failed"); });
    expect(await fala()).toMatch(/sem internet/);
    responde(() => new Response('{"error":{"message":"could not process file"}}', { status: 400 }));
    expect(await fala()).toMatch(/Não entendi o áudio/);
    responde(() => new Response("rate limit", { status: 429 }));
    expect(await fala()).toMatch(/limite de uso/);
    responde(() => new Response("bad gateway", { status: 502 }));
    expect(await fala()).toMatch(/fora do ar/);
    responde(() => new Response("", { status: 401 }));
    expect(await fala()).toMatch(/chave da Groq/);
  }, 20_000);

  it("só com o Gemini: a falha é a dele, não a falta da chave da Groq", async () => {
    v.groq = ""; v.gemini = "x";
    responde(() => { throw new TypeError("fetch failed"); });
    expect(await fala()).toMatch(/sem internet/);
  });

  it("demora não é falta de internet, e a chave recusada diz de quem é", () => {
    expect(networkError("TimeoutError: The operation was aborted due to timeout").spoken).toMatch(/Demorou demais/);
    expect(apiKeyError("gemini").spoken).toMatch(/chave do Gemini/);
    expect(falaDaFalha("qualquer outra coisa")).toMatch(/^Travei/);
  });

  it("a ferramenta que falha fala em português, sem o nome dela nem o erro cru", async () => {
    const f = FERRAMENTAS.find((x) => x.name === "clima")!;
    vi.spyOn(f, "executar").mockRejectedValueOnce(networkError("TypeError: fetch failed"));
    const r = await executarFerramenta("clima", {});
    expect(r).toMatch(/^Não consegui: Estou sem internet/);
    expect(r).not.toMatch(/fetch|clima/);
  });
});
