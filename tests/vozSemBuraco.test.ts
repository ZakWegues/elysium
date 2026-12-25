import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 25/12: a troca de voz com o relógio na mão. Tudo de fora é dublê: a porta e o WebSocket do
 * VoiceStudio, o Gemini (streaming) e o Edge. O tocador anota o que saiu, de que voz e por quanto tempo.
 */
const cfg = { vozProvedor: "gemini", vozGemini: "Kore", vozBaixaDeNoite: false, velocidadeFala: 0, voice: "pt-BR-FranciscaNeural", voiceStudioVoz: "" };
vi.mock("electron", () => ({ app: { getPath: () => process.env.TEMP ?? "." } }));
vi.mock("../src/main/config", () => ({ getConfig: () => cfg, getGeminiKey: () => "k" }));
vi.mock("../src/services/modos", () => ({ modoAtivo: () => null, modoDeConta: () => false }));
vi.mock("../src/services/cotaGemini", () => ({ cotaEsgotada: () => false, registrarUsoGemini: () => {} }));
vi.mock("../src/services/voiceStudio", () => ({ VOICESTUDIO_URL: "http://127.0.0.1:3900", vozesDoStudio: async () => [], escolherPerfilStudio: () => null }));

const porta = { aberta: false, batidas: 0 };
vi.mock("node:net", () => ({ connect: () => {
  porta.batidas++;
  const s = Object.assign(new EventEmitter(), { destroy() {}, setTimeout() {} });
  setTimeout(() => (porta.aberta ? s.emit("connect") : s.emit("error", new Error("ECONNREFUSED"))), 1);
  return s;
} }));

const edge = { ms: 900, falha: false, trava: false, pedidos: [] as string[] };
vi.mock("msedge-tts", () => ({
  OUTPUT_FORMAT: { AUDIO_24KHZ_48KBITRATE_MONO_MP3: "mp3" },
  MsEdgeTTS: class {
    async setMetadata() { if (edge.falha) throw new Error("sem rede"); }
    toStream(t: string) {
      edge.pedidos.push(t);
      const audioStream = new EventEmitter();
      if (edge.trava) { setTimeout(() => audioStream.emit("error", new Error("parado")), 8000); return { audioStream, metadataStream: null }; }
      setTimeout(() => { audioStream.emit("data", Buffer.alloc(6000)); audioStream.emit("end"); }, edge.ms); // 1 s de MP3
      return { audioStream, metadataStream: null };
    }
  },
}));

/** Como cada modelo responde: recusa, ou o áudio em pedaços (`[quando, quanto]` em ms) e o fim. */
type Plano = { status?: number; corpo?: string; cabecalho?: Record<string, string>; pedacos?: [number, number][]; cai?: number };
const LITE = "gemini-3.8-flash-lite-tts", FLASH = "gemini-3.8-flash-tts";
const plano: Record<string, Plano> = {};
const pedidos: { modelo: string; texto: string; sinal?: AbortSignal | null }[] = [];
const bytes = (ms: number, voz: number) => Buffer.alloc(ms * 48, voz);
async function gemini(_url: string, init: RequestInit): Promise<Response> {
  const c = JSON.parse(String(init.body));
  pedidos.push({ modelo: c.model, texto: c.input[0].content[0].text, sinal: init.signal });
  const p = plano[c.model];
  await new Promise((r) => setTimeout(r, 300));
  if (p.status) return new Response(p.corpo ?? "{}", { status: p.status, headers: p.cabecalho });
  return new Response(new ReadableStream({
    start(ctl) {
      const enc = new TextEncoder();
      const quebrar = () => { try { ctl.error(new Error("terminated")); } catch { /* já acabou */ } };
      init.signal?.addEventListener("abort", quebrar);
      for (const [em, ms] of p.pedacos ?? []) setTimeout(() => {
        try { ctl.enqueue(enc.encode(`data: ${JSON.stringify({ event_type: "step.delta", delta: { type: "audio", data: bytes(ms, c.model === LITE ? 1 : 2).toString("base64") } })}\n\n`)); } catch { /* cortado */ }
      }, em);
      const ultimo = Math.max(0, ...(p.pedacos ?? []).map(([em]) => em));
      if (p.cai !== undefined) setTimeout(quebrar, p.cai);
      else if (p.pedacos) setTimeout(() => { try { ctl.close(); } catch { /* cortado */ } }, ultimo + 1);
    },
  }));
}

/** O WebSocket do estúdio. `abre: false` = a porta atende e a conexão cai. */
const estudio = { abre: true, mudo: false, semAudio: false, comeca: 1600, cai: 0, conexoes: 0, textos: [] as string[] };
class WsFalso {
  static OPEN = 1;
  readyState = 0; binaryType = "";
  onopen: (() => void) | null = null; onerror: (() => void) | null = null; onclose: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor() {
    estudio.conexoes++;
    if (estudio.mudo) return;
    setTimeout(() => { if (!estudio.abre) { this.onerror?.(); this.onclose?.(); return; } this.readyState = 1; this.onopen?.(); }, 2);
  }
  send(m: string) {
    estudio.textos.push(JSON.parse(m).text);
    if (estudio.semAudio) { setTimeout(() => { this.onmessage?.({ data: '{"type":"start","sample_rate":24000}' }); this.onmessage?.({ data: '{"type":"done"}' }); }, 200); return; }
    const audio = (ms: number) => { if (this.readyState === 1) this.onmessage?.({ data: new Uint8Array(bytes(ms, 3)).buffer }); };
    setTimeout(() => { if (this.readyState === 1) this.onmessage?.({ data: '{"type":"start","sample_rate":24000}' }); audio(1000); }, estudio.comeca);
    if (estudio.cai) { setTimeout(() => { this.readyState = 3; this.onclose?.(); }, estudio.cai); return; }
    setTimeout(() => { if (this.readyState === 1) this.onmessage?.({ data: '{"type":"done"}' }); }, estudio.comeca + 10);
  }
  close() { this.readyState = 3; }
}

type Saida = { voz: "lite" | "flash" | "studio" | "edge"; em: number; ms: number };
const saiu: Saida[] = [];
let cortou = 0;
const vozes = () => saiu.map((s) => s.voz).filter((v, i, l) => v !== l[i - 1]);

async function abrirApp() {
  vi.resetModules();
  const stream = await import("../src/services/vozStudioStream");
  const tts = await import("../src/services/tts");
  let fimEm = 0;
  const depois = new Set<NodeJS.Timeout>();
  const acabar = (id: string) => { const t = setTimeout(() => stream.tocou(id), Math.max(0, fimEm - Date.now())); depois.add(t); };
  const agendar = (voz: Saida["voz"], ms: number) => { const em = Math.max(Date.now(), fimEm); saiu.push({ voz, em, ms }); fimEm = em + ms; };
  stream.registrarTocador({
    pcm: (_id, pcm) => agendar((["", "lite", "flash", "studio"] as const)[pcm[0]] as Saida["voz"], pcm.length / 48),
    arquivo: (id) => { agendar("edge", 1000); acabar(id); },
    fim: acabar,
    parar: () => { cortou++; fimEm = 0; depois.forEach(clearTimeout); depois.clear(); },
  });
  return { ...tts, ...stream };
}
const passar = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const FRASE = "A prova da escola é no próximo domingo, e o portão fecha bem cedo, então saia de casa com folga.";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 25, 15, 0) });
  vi.stubGlobal("fetch", gemini);
  vi.stubGlobal("WebSocket", WsFalso);
  for (const m of ["log", "warn", "error"] as const) vi.spyOn(console, m).mockImplementation(() => {});
  saiu.length = pedidos.length = edge.pedidos.length = estudio.textos.length = 0;
  cortou = porta.batidas = estudio.conexoes = estudio.cai = 0;
  Object.assign(cfg, { vozProvedor: "gemini", voice: "pt-BR-FranciscaNeural" });
  Object.assign(porta, { aberta: false });
  Object.assign(edge, { ms: 900, falha: false, trava: false });
  Object.assign(estudio, { abre: true, mudo: false, semAudio: false, comeca: 1600 });
  plano[LITE] = plano[FLASH] = { pedacos: [[800, 1000], [900, 1000]] };
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const falhasDoStudio = () => vi.mocked(console.warn).mock.calls.filter(([m]) => String(m).startsWith("[TTS] VoiceStudio")).length;

describe("VoiceStudio (item 1)", () => {
  beforeEach(() => { cfg.vozProvedor = "voicestudio"; });

  it("fechado: nenhuma conexão e nenhuma falha, em fala nenhuma; a batida na porta tem cache", async () => {
    const app = await abrirApp();
    for (const t of ["Uma.", "Duas.", "Três."]) { void app.synthesize(t); await passar(4000); }
    expect(estudio.conexoes).toBe(0);
    expect(falhasDoStudio()).toBe(0);
    expect(porta.batidas).toBe(1);
    expect(vozes()).toEqual(["lite"]);
  });

  it("abriu depois: volta a ser usado sozinho; fechou parado: não conta como falha", async () => {
    const app = await abrirApp();
    void app.synthesize("Primeira."); await passar(20_000);
    porta.aberta = true;
    void app.synthesize("Segunda."); await passar(20_000);
    expect(vozes()).toEqual(["lite", "studio"]);
    expect(falhasDoStudio()).toBe(0);
  });

  it("aberto mas quebrado: uma falha só, e descansa cada vez mais", async () => {
    Object.assign(porta, { aberta: true }); estudio.abre = false;
    const app = await abrirApp();
    for (let i = 0; i < 6; i++) { void app.synthesize(`Frase ${i}.`); await passar(40_000); } // 4 min
    expect(falhasDoStudio()).toBe(1);
    await passar(2 * 60_000);
    void app.synthesize("Depois do descanso."); await passar(5000);
    expect(falhasDoStudio()).toBe(2);
    void app.synthesize("Cinco minutos não bastam mais."); await passar(6 * 60_000);
    expect(falhasDoStudio()).toBe(2);
  });

  it("caiu e foi reaberto: volta sem esperar o descanso", async () => {
    Object.assign(porta, { aberta: true }); estudio.abre = false;
    const app = await abrirApp();
    void app.synthesize("Caiu."); await passar(20_000);
    porta.aberta = false;
    void app.synthesize("Fechado."); await passar(20_000);
    porta.aberta = true; estudio.abre = true;
    void app.synthesize("De volta."); await passar(20_000);
    expect(vozes().at(-1)).toBe("studio");
    expect(falhasDoStudio()).toBe(1);
  });

  it("caiu no meio: um relógio esquecido não conta a mesma queda duas vezes", async () => {
    Object.assign(porta, { aberta: true }); estudio.cai = 1700;
    const app = await abrirApp();
    void app.synthesize(FRASE); await passar(90_000);
    expect(falhasDoStudio()).toBe(1);
  });

  it("demorou e a conexão também não abriu: é uma queda só, 5 min de descanso", async () => {
    Object.assign(porta, { aberta: true }); estudio.mudo = true;
    const app = await abrirApp();
    void app.synthesize("Primeira."); await passar(12_000);
    expect(falhasDoStudio()).toBe(1);
    estudio.mudo = false;
    await passar(5.5 * 60_000);
    void app.synthesize("Cinco minutos e meio depois."); await passar(8000);
    expect(vozes().at(-1)).toBe("studio");
  });

  it("terminou sem mandar som: a outra voz fala na hora, e ele não é punido", async () => {
    Object.assign(porta, { aberta: true }); estudio.semAudio = true;
    const app = await abrirApp();
    const t0 = Date.now();
    void app.synthesize("Uma frase."); await passar(10_000);
    expect(vozes()).toEqual(["lite"]);
    expect(saiu[0].em - t0).toBeLessThan(2000);
    expect(falhasDoStudio()).toBe(0);
  });

  it("demorou (carregando o modelo): a do Gemini já está pronta quando o prazo acaba", async () => {
    Object.assign(porta, { aberta: true }); estudio.comeca = 20_000;
    const app = await abrirApp();
    const t0 = Date.now();
    void app.synthesize("Oi."); await passar(30_000);
    expect(vozes()).toEqual(["lite"]);
    expect(saiu[0].em - t0).toBeLessThan(4100);
  });
});

describe("cota da voz do Gemini (item 2)", () => {
  it("recusou com prazo: não tenta antes; o outro modelo segue falando", async () => {
    plano[LITE] = { status: 429, corpo: '{"error":{"message":"Quota exceeded. Please retry in 10m2.5s."}}' };
    const app = await abrirApp();
    void app.synthesize("Uma."); await passar(9 * 60_000);
    void app.synthesize("Duas."); await passar(5000);
    expect(pedidos.map((p) => p.modelo)).toEqual([LITE, FLASH, FLASH]);
    expect(vozes()).toEqual(["flash"]);
    plano[LITE] = plano[FLASH];
    await passar(60_000);
    void app.synthesize("Três."); await passar(5000);
    expect(pedidos.at(-1)?.modelo).toBe(LITE);
  });

  it("o cabeçalho retry-after e a cota do dia também seguram", async () => {
    plano[LITE] = { status: 429, cabecalho: { "retry-after": "600" } };
    plano[FLASH] = { status: 429, corpo: '{"error":{"details":[{"violations":[{"quotaId":"RequestsPerDay"}]}]}}' };
    const app = await abrirApp();
    void app.synthesize("Uma."); await passar(9 * 60_000);
    void app.synthesize("Duas."); await passar(5000);
    expect(pedidos).toHaveLength(2);
    await passar(60_000);
    void app.synthesize("Três."); await passar(5000);
    expect(pedidos.map((p) => p.modelo)).toEqual([LITE, FLASH, LITE]);
  });

  it("um fora do ar (503) não derruba o outro", async () => {
    plano[LITE] = { status: 503 };
    const app = await abrirApp();
    void app.synthesize("Uma."); await passar(5000);
    void app.synthesize("Duas."); await passar(5000);
    expect(pedidos.map((p) => p.modelo)).toEqual([LITE, FLASH, FLASH]);
    expect(vozes()).toEqual(["flash"]);
  });
});

describe("troca sem buraco (item 3)", () => {
  it("caiu antes do primeiro som: o Edge diz a frase inteira, uma vez", async () => {
    plano[LITE] = plano[FLASH] = { status: 500 };
    const app = await abrirApp();
    void app.synthesize(FRASE); await passar(10_000);
    expect(vozes()).toEqual(["edge"]);
    expect(saiu).toHaveLength(1);
    expect(edge.pedidos).toEqual([FRASE]);
  });

  it("demorou: aos 2,5 s a do Edge já está pronta e sai na hora; o Gemini atrasado não entra por cima", async () => {
    plano[LITE] = { pedacos: [[6000, 1000]] };
    const app = await abrirApp();
    const t0 = Date.now();
    void app.synthesize(FRASE); await passar(15_000);
    expect(vozes()).toEqual(["edge"]);
    expect(saiu[0].em - t0).toBeLessThanOrEqual(2510);
  });

  it("passou do prazo com o Edge lento: fala quem ficar pronta primeiro", async () => {
    plano[LITE] = { pedacos: [[2700, 1000]] }; edge.ms = 5000;
    const app = await abrirApp();
    const t0 = Date.now();
    void app.synthesize(FRASE); await passar(15_000);
    expect(vozes()).toEqual(["lite"]);
    expect(saiu[0].em - t0).toBeLessThan(3100);
  });

  it("o primeiro modelo recusou: a reserva começa ali, sem esperar a demora", async () => {
    plano[LITE] = { status: 429 }; plano[FLASH] = { pedacos: [[9000, 1000]] };
    const app = await abrirApp();
    void app.synthesize(FRASE); await passar(400);
    expect(edge.pedidos).toHaveLength(1);
  });

  it("a frase preparada já tinha tropeçado: a reserva sai junto com ela", async () => {
    plano[LITE] = { status: 429 }; plano[FLASH] = { pedacos: [[9000, 1000]] };
    const app = await abrirApp();
    app.preSintetizar(FRASE); await passar(500);
    void app.synthesize(FRASE); await passar(1);
    expect(edge.pedidos).toEqual([FRASE]);
  });

  it("trocou de voz: a frase seguinte já vai sendo refeita na voz nova", async () => {
    plano[LITE] = { pedacos: [[9000, 1000]] };
    const app = await abrirApp();
    void app.synthesize(FRASE); app.preSintetizar("A seguinte.");
    await passar(2600);
    expect(edge.pedidos).toEqual([FRASE, "A seguinte."]);
  });

  it("caiu no meio: o outro modelo termina na mesma voz, do ponto em que parou", async () => {
    plano[LITE] = { pedacos: [[800, 2800]], cai: 900 };
    const app = await abrirApp();
    void app.synthesize(FRASE); await passar(20_000);
    expect(vozes()).toEqual(["lite", "flash"]);
    expect(edge.pedidos).toEqual([]);
    const falta = pedidos[1].texto;
    expect(FRASE.endsWith(falta)).toBe(true);
    expect(falta.length).toBeLessThan(FRASE.length);
    expect(falta.length).toBeGreaterThan(FRASE.length - 2800 / 70);
    // Sem silêncio no meio: o segundo pedaço começa antes de o primeiro acabar de tocar.
    expect(saiu[1].em).toBe(saiu[0].em + saiu[0].ms);
  });

  it("parou no meio sem fechar: depois de 5 s vale como queda", async () => {
    plano[LITE] = { pedacos: [[800, 2800]], cai: 60_000 };
    const app = await abrirApp();
    void app.synthesize(FRASE); await passar(10_000);
    expect(vozes()).toEqual(["lite", "flash"]);
  });

  it("os dois caíram no meio: o Edge diz só o que falta, e a frase seguinte também é dele", async () => {
    plano[LITE] = { pedacos: [[800, 2800]], cai: 900 }; plano[FLASH] = { status: 503 };
    const app = await abrirApp();
    void app.synthesize(FRASE);
    app.preSintetizar("A frase seguinte, que vinha no Gemini.");
    await passar(6000);
    void app.synthesize("A frase seguinte, que vinha no Gemini."); await passar(6000);
    expect(vozes()).toEqual(["lite", "edge"]);
    expect(FRASE.endsWith(edge.pedidos.find((t) => FRASE.includes(t))!)).toBe(true);
    expect(edge.pedidos.filter((t) => FRASE.includes(t))).toHaveLength(1);
    expect(edge.pedidos.filter((t) => t.startsWith("A frase"))).toHaveLength(1);
  });

  it("os dois modelos caíram no meio: a repetição do segundo não faz pular palavra", async () => {
    // Cada um disse 40 letras, a 70 ms por letra; o segundo voltou à vírgula, 24 letras atrás de onde o primeiro parou.
    const frase = "Hoje tem prova, e o portão da escola fecha bem cedo então saia de casa com folga porque o trânsito costuma parar";
    plano[LITE] = plano[FLASH] = { pedacos: [[800, 2800]], cai: 900 };
    const app = await abrirApp();
    void app.synthesize(frase); await passar(20_000);
    expect(pedidos[1].texto).toBe(frase.slice(16));
    expect(frase.endsWith(edge.pedidos[0])).toBe(true);
    expect(frase.length - edge.pedidos[0].length).toBeLessThanOrEqual(16 + 40);
  });

  it("trocou para o Edge: o que vinha do Gemini para a frase seguinte é solto, não gasta cota", async () => {
    plano[LITE] = plano[FLASH] = { pedacos: [[9000, 1000]] };
    const app = await abrirApp();
    void app.synthesize(FRASE); app.preSintetizar("A frase seguinte."); await passar(6000);
    expect(pedidos.map((p) => p.sinal?.aborted)).toEqual([true, true]);
    expect(vozes()).toEqual(["edge"]);
  });

  it("uma resposta, uma voz: o Gemini descansado não volta no meio dela, só na próxima", async () => {
    plano[LITE] = plano[FLASH] = { status: 500 };
    const app = await abrirApp();
    void app.synthesize("Um."); await passar(5000);
    plano[LITE] = plano[FLASH] = { pedacos: [[800, 1000]] };
    for (let i = 0; i < 30; i++) { void app.synthesize(`Frase ${i}.`); await passar(5000); } // 2,5 min emendados
    expect(vozes()).toEqual(["edge"]);
    await passar(10_000);
    void app.synthesize("Outra resposta."); await passar(5000);
    expect(vozes()).toEqual(["edge", "lite"]);
  });

  it("texto com < não quebra o pedido ao Edge, que é XML", async () => {
    cfg.vozProvedor = "edge";
    const app = await abrirApp();
    void app.synthesize("x < y e pronto"); await passar(5000);
    expect(edge.pedidos).toEqual(["x &lt; y e pronto"]);
  });
});

describe("falhou tudo (item 4)", () => {
  it("só texto, um aviso, e as frases seguintes nem esperam; voltou a falar, o aviso rearma", async () => {
    plano[LITE] = plano[FLASH] = { status: 500 }; edge.falha = true;
    const app = await abrirApp();
    const aviso = vi.fn();
    app.aoFicarSemVoz(aviso);
    const p = app.synthesize("Uma."); await passar(10_000); await p;
    await app.synthesize("Duas, na mesma resposta.");
    await passar(60_000);
    void app.synthesize("Três."); await passar(20_000);
    expect(aviso).toHaveBeenCalledTimes(1);
    expect(saiu).toEqual([]);
    edge.falha = false;
    await passar(60_000);
    void app.synthesize("Voltou."); await passar(10_000);
    expect(saiu).toHaveLength(1);
    edge.falha = true;
    void app.synthesize("Caiu de novo."); await passar(20_000);
    expect(aviso).toHaveBeenCalledTimes(2);
  });
});

describe("nada para dizer, ou preso", () => {
  it.each(["gemini", "edge", "voicestudio"])("só pontuação não é fala (%s): nenhum pedido, nenhum aviso, e a próxima sai", async (prov) => {
    cfg.vozProvedor = prov; porta.aberta = prov === "voicestudio";
    const app = await abrirApp();
    const aviso = vi.fn();
    app.aoFicarSemVoz(aviso);
    for (const t of ["😉!", "(😉)", " ... "]) { app.preSintetizar(t); void app.synthesize(t); await passar(5000); }
    expect([pedidos.length, edge.pedidos.length, estudio.textos.length]).toEqual([0, 0, 0]);
    void app.synthesize("Agora sim."); await passar(5000);
    expect(saiu.length).toBeGreaterThan(0);
    expect(aviso).not.toHaveBeenCalled();
  });

  it("a síntese travou por 30 s: avisa já na primeira frase", async () => {
    // Cada tentativa são 8 s na voz escolhida e 8 s na reserva: o relógio da fala acaba antes delas.
    cfg.vozProvedor = "edge"; cfg.voice = "pt-BR-ThalitaMultilingualNeural"; edge.trava = true;
    const app = await abrirApp();
    const aviso = vi.fn();
    app.aoFicarSemVoz(aviso);
    let soltou = false;
    void app.synthesize("Uma.").then(() => { soltou = true; }); await passar(30_000);
    expect(soltou).toBe(true);
    expect(aviso).toHaveBeenCalledTimes(1);
  });
});

describe("interromper (item 5)", () => {
  const calado = async (app: Awaited<ReturnType<typeof abrirApp>>) => { const n = saiu.length; app.cancelSpeak(); await passar(30_000); expect(saiu.length).toBe(n); };

  it("esperando o Gemini, esperando o Edge ou tocando: resolve na hora e nada mais sai", async () => {
    for (const ms of [0, 200, 1000, 1500, 2600]) {
      plano[LITE] = { pedacos: [[ms === 2600 ? 9000 : 800, 1000], [1400, 1000], [3000, 1000]] };
      const app = await abrirApp();
      let resolveu = false;
      void app.synthesize(FRASE).then(() => { resolveu = true; });
      app.preSintetizar("A seguinte.");
      await passar(ms);
      app.cancelSpeak();
      await Promise.resolve(); await Promise.resolve(); await passar(0);
      expect(resolveu).toBe(true);
      await calado(app);
    }
  });

  it("parou e pediu a mesma frase: a nova não herda o pedido cortado", async () => {
    const app = await abrirApp();
    void app.synthesize(FRASE); app.preSintetizar("A seguinte."); await passar(500);
    app.cancelSpeak();
    // Os dois pedidos foram soltos: não gastam banda nem voltam depois.
    expect(pedidos.map((p) => p.sinal?.aborted)).toEqual([true, true]);
    void app.synthesize(FRASE); await passar(10_000);
    expect(vozes()).toEqual(["lite"]);
    expect(edge.pedidos).toEqual([]);
  });

  it("no estúdio: larga o que ia gerar, a fala nova não espera a velha e não conta falha", async () => {
    cfg.vozProvedor = "voicestudio"; porta.aberta = true;
    const app = await abrirApp();
    void app.synthesize("Velha um."); app.preSintetizar("Velha dois.");
    await passar(500);
    app.cancelSpeak();
    const t0 = Date.now();
    void app.synthesize("Nova."); await passar(10_000);
    expect(estudio.textos).toEqual(["Velha um.", "Nova."]);
    expect(saiu).toHaveLength(1);
    expect(saiu[0].em - t0).toBeLessThan(1700);
    expect(falhasDoStudio()).toBe(0);
    expect(cortou).toBeGreaterThan(0);
  });

  it("no estúdio a frase de agora é pedida antes da seguinte", async () => {
    cfg.vozProvedor = "voicestudio"; porta.aberta = true;
    const app = await abrirApp();
    void app.synthesize("Agora."); app.preSintetizar("Depois."); await passar(10_000);
    expect(estudio.textos).toEqual(["Agora.", "Depois."]);
  });
});

describe("medir (item 7)", () => {
  it("diz o tempo do primeiro som de cada voz e não toca nada", async () => {
    cfg.vozProvedor = "voicestudio"; porta.aberta = true;
    const app = await abrirApp();
    const medir = async (voz: string) => { const p = app.medirVoz(FRASE, voz); await passar(10_000); return p; };
    expect(await medir("gemini")).toMatchObject({ primeiroMs: 1100, falaMs: 2000, letras: FRASE.length });
    expect(await medir("edge")).toMatchObject({ primeiroMs: 900 });
    expect((await medir("studio")).primeiroMs).toBeGreaterThanOrEqual(1600);
    expect(saiu).toEqual([]);
    plano[LITE] = plano[FLASH] = { status: 500 };
    expect(await medir("gemini")).toMatchObject({ primeiroMs: null });
  });
});
