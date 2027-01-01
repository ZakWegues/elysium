import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getAppPath: () => "", isPackaged: false, on: () => {} }, nativeImage: {}, safeStorage: {}, BrowserWindow: { getAllWindows: () => [] } }));
const pc = vi.hoisted(() => ({ jogo: "", aberto: false }));
vi.mock("../src/services/gpuGuard", () => ({ quemOcupaGpu: async () => pc.jogo || null }));
vi.mock("../src/services/ollamaVivo", () => ({ garantirOllama: async () => true }));
import { FILA, pensar, perdoarTodos, triar } from "../src/services/lume/cerebro";

const [groq, gemini] = FILA.pensar, certo = JSON.stringify({ choices: [{ message: { content: "{\"tipo\":\"tela\",\"pedido\":\"x\",\"resposta\":\"\"}" } }] });
let cheio = false, vistos: string[] = [];
beforeEach(() => {
  vi.useFakeTimers(); perdoarTodos(); cheio = false; vistos = [];
  vi.stubGlobal("fetch", async (u: string, o: { body: string }) => {
    if (u.endsWith("/api/ps")) return new Response(JSON.stringify({ models: pc.aberto ? [{ name: "local" }] : [] }));
    const { model } = JSON.parse(o.body) as { model: string }; vistos.push(model);
    return model === groq.modelo && cheio ? new Response("Rate limit reached, tokens per minute", { status: 429, headers: { "retry-after": "7" } }) : new Response(certo);
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it("limite por minuto: a IA rápida volta no prazo que ela mesma deu, não em 65 s", async () => {
  const pedir = () => triar({ pedido: "x", conversa: [], janela: "" }, new AbortController().signal, { fila: { pensar: [groq, gemini], mirar: [] }, rota: () => ({ url: "http://x", chave: "k" }), local: null });
  cheio = true; await pedir(); expect(vistos).toEqual([groq.modelo, gemini.modelo]);
  cheio = false; vistos = []; vi.setSystemTime(Date.now() + 5000); await pedir(); expect(vistos).toEqual([gemini.modelo]);
  vistos = []; vi.setSystemTime(Date.now() + 3000); await pedir(); expect(vistos).toEqual([groq.modelo]);
});

it("todas no limite: espera a que volta primeiro, avisa em quantos segundos e responde", async () => {
  cheio = true; const avisos: number[] = [];
  const r = pensar({ pedido: "x", conversa: [], passos: [], janela: { titulo: "", processo: "", elementos: [] }, jpg: "", icones: [], apelidos: [], aoEsperar: (s: number) => avisos.push(s) } as never, new AbortController().signal, () => "ok" as never, { fila: { pensar: [groq], mirar: [] }, rota: () => ({ url: "http://x", chave: "k" }), local: null });
  await vi.advanceTimersByTimeAsync(3000); expect(vistos).toHaveLength(1); cheio = false;
  await vi.advanceTimersByTimeAsync(6000); expect(await r).toBe("ok"); expect(avisos).toEqual([8]); expect(vistos).toHaveLength(2);
});

it("provedor cheio (503): espera uns segundos e tenta de novo em vez de largar a tarefa", async () => {
  let vez = 0; vi.stubGlobal("fetch", async () => ++vez === 1 ? new Response("overloaded", { status: 503 }) : new Response(certo));
  const r = pensar({ pedido: "x", conversa: [], passos: [], janela: { titulo: "", processo: "", elementos: [] }, jpg: "", icones: [], apelidos: [] } as never, new AbortController().signal, () => "ok" as never, { fila: { pensar: [groq], mirar: [] }, rota: () => ({ url: "http://x", chave: "k" }), local: null });
  await vi.advanceTimersByTimeAsync(9000); expect(await r).toBe("ok"); expect(vez).toBe(2);
});

it("nuvem toda no limite: o modelo do PC assume na hora, e só espera se um jogo estiver com a placa", async () => {
  const local = { provedor: "ollama", modelo: "local" } as never, avisos: number[] = [];
  const pedir = () => pensar({ pedido: "x", conversa: [], passos: [], janela: { titulo: "", processo: "", elementos: [] }, jpg: "", icones: [], apelidos: [], aoEsperar: (s: number) => avisos.push(s) } as never, new AbortController().signal, () => "ok" as never, { fila: { pensar: [groq], mirar: [] }, rota: () => ({ url: "http://x", chave: "k" }), local });
  cheio = true; pc.aberto = true; let r = pedir(); await vi.advanceTimersByTimeAsync(100); expect(await r).toBe("ok"); expect(vistos.at(-1)).toBe("local"); expect(avisos).toEqual([]);
  pc.jogo = "Fortnite"; vistos = []; r = pedir(); await vi.advanceTimersByTimeAsync(3000); expect(avisos).toHaveLength(1);
  cheio = false; await vi.advanceTimersByTimeAsync(9000); expect(await r).toBe("ok"); expect(vistos.at(-1)).toBe(groq.modelo); pc.jogo = "";
  // Fechado: manda abrir por fora e espera a nuvem, em vez de ficar preso na abertura.
  cheio = true; pc.aberto = false; vistos = []; perdoarTodos(); r = pedir(); await vi.advanceTimersByTimeAsync(3000); expect(vistos).toEqual([groq.modelo, "local"]); expect(avisos).toHaveLength(2);
  cheio = false; await vi.advanceTimersByTimeAsync(9000); expect(await r).toBe("ok"); expect(vistos.at(-1)).toBe(groq.modelo);
});
