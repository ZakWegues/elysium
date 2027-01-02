import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/services/liveGemini", () => ({ modeloDoAoVivo: async () => ({ chave: "k", modelo: "gemini-live-x" }), esquecerModeloLive: vi.fn() }));
vi.mock("electron", () => ({ nativeImage: { createFromBuffer: () => ({ resize: () => ({ toJPEG: () => Buffer.from("x") }) }) }, app: { getPath: () => `${process.env.TEMP}/lume-ao-vivo-pensa` } }));
import { FILA, pensar, perdoarTodos, ver } from "../src/services/lume/cerebro";
import { parametrosDoGemini } from "../src/services/lume/cerebroAoVivo";

/* eslint-disable @typescript-eslint/no-explicit-any */
const enviados: any[] = [];
class Soquete {
  static OPEN = 1; readyState = 1; onopen: any; onmessage: any; onclose: any; onerror: any;
  constructor() { setTimeout(() => this.onopen?.(), 0); }
  send(t: string): void {
    const j = JSON.parse(t); enviados.push(j);
    setTimeout(() => this.onmessage?.({ data: JSON.stringify(j.setup ? { setupComplete: {} } : { toolCall: { functionCalls: [{ name: "responder", args: { vejo: "ao vivo", passos: [] } }] } }) }), 0);
  }
  close(): void { this.readyState = 3; }
}
const rota = () => ({ url: "http://x", chave: "k" }), sinal = () => new AbortController().signal;
const dados = (jpg: string) => ({ pedido: "clica no círculo", conversa: [], passos: [], janela: { titulo: "", processo: "", elementos: [] }, jpg, icones: [], apelidos: [] }) as never;
const vistos: string[] = [];
beforeEach(() => { enviados.length = 0; vistos.length = 0; perdoarTodos(); vi.stubGlobal("WebSocket", Soquete); vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => { vistos.push(JSON.parse(o.body).model); return new Response("cheio", { status: 429 }); }); });

describe("Lume: quem pensa", () => {
  it("sem foto, os de texto vão na frente", async () => {
    await pensar(dados(""), sinal(), (t) => JSON.parse(t), { rota, local: null } as never);
    expect(vistos).toEqual([...FILA.pensar.filter((e) => e.soTexto).map((e) => e.modelo), "qwen/qwen3.8-27b"]);
  });
  it("com foto, quem só lê texto fica de fora e o ao vivo recebe a foto", async () => {
    const r = await pensar(dados("FOTO"), sinal(), (t) => JSON.parse(t), { rota, local: null } as never) as any;
    expect(r.vejo).toBe("ao vivo"); expect(vistos.filter((m) => FILA.pensar.some((e) => e.soTexto && e.modelo === m))).toEqual([]);
    expect(enviados.find((x) => x.clientContent).clientContent.turns[0].parts[0].inlineData.data).toBe("FOTO");
  });
  it("o ao vivo também responde outras perguntas, com o esquema delas", async () => {
    await ver("onde?", { type: "object", properties: { x: { type: ["integer", "null"] }, modo: { type: "string", enum: ["a", "b"] } }, required: ["x"] }, "FOTO", sinal(), true, { rota, local: null } as never);
    expect(enviados.find((x) => x.setup?.tools[0].functionDeclarations[0].parameters.properties.modo).setup.tools[0].functionDeclarations[0].parameters).toEqual({ type: "OBJECT", properties: { x: { type: "INTEGER", nullable: true }, modo: { type: "STRING", enum: ["a", "b"] } }, required: ["x"] });
    expect(parametrosDoGemini({ type: "array", items: { type: "number" } })).toEqual({ type: "ARRAY", items: { type: "NUMBER" } });
  });
});
