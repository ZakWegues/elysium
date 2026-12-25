import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getAppPath: () => "", isPackaged: false, on: () => {} }, nativeImage: {}, safeStorage: {}, BrowserWindow: { getAllWindows: () => [] } }));
import { FILA, perdoarTodos, triar } from "../src/services/lume/cerebro";

const [groq, gemini] = FILA.pensar, certo = JSON.stringify({ choices: [{ message: { content: "{\"tipo\":\"tela\",\"pedido\":\"x\",\"resposta\":\"\"}" } }] });
let cheio = false, vistos: string[] = [];
beforeEach(() => {
  vi.useFakeTimers(); perdoarTodos(); cheio = false; vistos = [];
  vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => {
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
