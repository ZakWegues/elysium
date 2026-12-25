import { beforeEach, describe, expect, it, vi } from "vitest";

const cfg = { vozProvedor: "gemini", vozGemini: "Kore", vozBaixaDeNoite: false, velocidadeFala: 0, voice: "pt-BR-FranciscaNeural", sttModel: "whisper-large-v3-turbo" };
vi.mock("electron", () => ({ app: { getPath: () => process.env.TEMP ?? ".", isPackaged: false } }));
vi.mock("../src/main/config", () => ({ getConfig: () => cfg, getGeminiKey: () => "k", getApiKey: () => "g" }));
vi.mock("../src/services/modos", () => ({ modoAtivo: () => null, modoDeConta: () => false }));
vi.mock("../src/services/gostos", () => ({ nomesParaOuvir: () => ["Djavan"] }));
vi.mock("../src/services/cotaGemini", () => ({ cotaEsgotada: () => false, registrarUsoGemini: () => {} }));
vi.mock("../src/services/parakeet", () => ({ transcreverPcm: async () => "texto do parakeet" }));
vi.mock("msedge-tts", async () => {
  const { Readable } = await import("node:stream");
  return {
    OUTPUT_FORMAT: { AUDIO_24KHZ_48KBITRATE_MONO_MP3: "mp3" },
    MsEdgeTTS: class { async setMetadata() {} toStream() { return { audioStream: Readable.from([Buffer.from("mp3-do-edge")]), metadataStream: null }; } },
  };
});

const { comecouATempo, pausaDoGeminiLento, preSintetizar, synthesize } = await import("../src/services/tts");
const { novoFluxo, avisarFluxo, registrarTocador, tocou } = await import("../src/services/vozStudioStream");
const { audioDoEvento, fluxoVozGemini } = await import("../src/services/vozGemini");
const { corpoDoGemini, registrarDecodificador, textoDaInteracao, transcribe } = await import("../src/services/stt");

const evento = (pcm: Buffer) => `data: ${JSON.stringify({ event_type: "step.delta", delta: { type: "audio", data: pcm.toString("base64") } })}\n\n`;
const sse = (partes: string[]) => new Response(new ReadableStream({ start(c) { for (const p of partes) c.enqueue(new TextEncoder().encode(p)); c.close(); } }));

const { zerarCotas } = await import("../src/services/cotaProvedores");
const saiu: string[] = [];
registrarTocador({ pcm: () => { saiu.push("gemini"); }, arquivo: (id) => { saiu.push("edge"); tocou(id); }, fim: (id) => tocou(id), parar: () => {} });

describe("a fala começa no primeiro pedaço (21/12)", () => {
  beforeEach(() => { saiu.length = 0; zerarCotas(); });

  it("só o step.delta de áudio conta", () => {
    expect(audioDoEvento('{"event_type":"step.delta","delta":{"type":"audio","data":"AAA="}}')?.length).toBe(2);
    expect(audioDoEvento('{"event_type":"step.delta","delta":{"type":"text","text":"oi"}}')).toBeNull();
    expect(audioDoEvento("[DONE]")).toBeNull();
  });

  it("evento cortado no meio e amostra partida: o PCM sai inteiro", async () => {
    const inteiro = evento(Buffer.from([1, 2, 3])) + evento(Buffer.from([4, 5, 6]));
    const f = fluxoVozGemini("oi", "Kore", "x", { busca: async () => sse([inteiro.slice(0, 50), inteiro.slice(50)]) });
    await vi.waitFor(() => expect(f.pronto).toBe(true));
    expect(Buffer.concat(f.pedacos)).toEqual(Buffer.from([1, 2, 3, 4, 5, 6]));
  });

  it("um modelo de voz sem cota: o outro fala, no mesmo pedido", async () => {
    const busca = vi.fn(async () => busca.mock.calls.length === 1 ? new Response("{}", { status: 429 }) : sse([evento(Buffer.alloc(4))]));
    const f = fluxoVozGemini("oi", "Kore", "x", { busca });
    await vi.waitFor(() => expect(f.pronto).toBe(true));
    expect(f.falhou).toBe(false);
    expect(busca).toHaveBeenCalledTimes(2);
  });

  it("sem áudio ou recusado: falhou", async () => {
    const f = fluxoVozGemini("oi", "Kore", "x", { busca: async () => new Response("{}", { status: 429 }) });
    await vi.waitFor(() => expect(f.falhou).toBe(true));
  });

  it("comecouATempo: chegou, falhou ou passou do prazo", async () => {
    const a = novoFluxo(), b = novoFluxo(), c = novoFluxo();
    const pa = comecouATempo(a, 1000), pb = comecouATempo(b, 1000);
    a.pedacos.push(new Uint8Array(2)); avisarFluxo(a);
    b.falhou = true; avisarFluxo(b);
    expect([await pa, await pb, await comecouATempo(c, 5)]).toEqual([true, false, false]);
    expect(a.ouvintes.size + c.ouvintes.size).toBe(0);
  });

  it("a frase preparada é a mesma que toca (um pedido só); falhou, o resto vai no Edge", async () => {
    const busca = vi.fn(async () => sse([evento(Buffer.alloc(200))]));
    vi.stubGlobal("fetch", busca);
    preSintetizar("Segunda frase da resposta.");
    await synthesize("Segunda frase da resposta.");
    expect(saiu).toEqual(["gemini"]);
    expect(busca).toHaveBeenCalledTimes(1);

    saiu.length = 0;
    const recusa = vi.fn(async () => new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", recusa);
    await synthesize("Uma frase nova.");
    await synthesize("E outra logo depois.");
    expect(saiu).toEqual(["edge", "edge"]);
    expect(recusa).toHaveBeenCalledTimes(2); // os dois modelos na 1ª fala; a 2ª nem tenta
    expect([1, 2, 9].map((n) => pausaDoGeminiLento(n) / 60_000)).toEqual([2, 4, 30]);
    vi.unstubAllGlobals();
  });
});

describe("a escuta com reservas (21/12)", () => {
  const audio = new Uint8Array(30_011); // tamanho "quebrado": o prazo do pedido precisa ser inteiro
  it("corpo e resposta do modelo do Gemini", () => {
    expect(corpoDoGemini(new Uint8Array([1]), "audio/mp4", ["Djavan"])).toMatchObject({ model: "gemini-transcribe-1", input: [{ type: "audio", data: "AQ==", mime_type: "audio/mp4" }], generation_config: { transcription_config: { language_codes: ["pt-BR"], custom_vocabulary: ["Djavan"] } } });
    expect(textoDaInteracao({ steps: [{ type: "model_output", content: [{ type: "text", text: "oi Ely" }] }] })).toBe("oi Ely");
    expect(textoDaInteracao({ erro: 1 })).toBeNull();
  });
  it("Groq sem cota nos dois → Gemini; Gemini fora → Parakeet; nada → o erro da Groq", async () => {
    const urls: string[] = [];
    let gemini = 200;
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      urls.push(u.includes("groq") ? "groq" : "gemini");
      return u.includes("groq") ? new Response("requests per day", { status: 429 })
        : new Response(JSON.stringify({ output_text: "pelo gemini" }), { status: gemini });
    }));
    expect(await transcribe(audio)).toBe("pelo gemini");
    expect(urls).toEqual(["groq", "groq", "gemini"]);
    urls.length = 0; gemini = 429;
    registrarDecodificador(async () => new Float32Array(16_000));
    expect(await transcribe(audio)).toBe("texto do parakeet");
    expect(urls).toEqual(["gemini"]);
    registrarDecodificador(async () => null);
    await expect(transcribe(audio)).rejects.toThrow(/sem cota/);
    vi.unstubAllGlobals();
  });
});
