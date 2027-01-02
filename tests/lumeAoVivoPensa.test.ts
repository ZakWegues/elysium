import { beforeEach, describe, expect, it, vi } from "vitest";
const fora = vi.hoisted(() => new Set<string>());
vi.mock("../src/services/liveGemini", () => ({ modeloDoAoVivo: async (serve = (_m: string) => true) => { const modelo = ["gemini-2-velho", "gemini-live-x", "gemini-live-y"].find((m) => !fora.has(m) && serve(m)); return modelo ? { chave: "k", modelo } : null; }, esquecerModeloLive: (m: string) => { fora.add(m); } }));
vi.mock("electron", () => ({ nativeImage: { createFromBuffer: () => ({ resize: () => ({ toJPEG: () => Buffer.from("x") }) }) }, app: { getPath: () => `${process.env.TEMP}/lume-ao-vivo-pensa` } }));
import { FILA, pensar, perdoarTodos, ver } from "../src/services/lume/cerebro";
import { parametrosDoGemini } from "../src/services/lume/cerebroAoVivo";

/* eslint-disable @typescript-eslint/no-explicit-any */
const enviados: any[] = [], semCota = new Set<string>(); let fala = 0;
class Soquete {
  static OPEN = 1; readyState = 1; onopen: any; onmessage: any; onclose: any; onerror: any; modelo = "";
  constructor() { setTimeout(() => this.onopen?.(), 0); }
  send(t: string): void {
    const j = JSON.parse(t); enviados.push(j); if (j.setup) this.modelo = j.setup.model.replace("models/", "");
    if (!j.setup && fala-- > 0) { setTimeout(() => this.onmessage?.({ data: JSON.stringify({ serverContent: { modelTurn: { parts: [{ inlineData: { data: "x" } }] } } }) }), 0); return; }
    if (!j.setup && semCota.has(this.modelo)) { setTimeout(() => this.onclose?.({ code: 1011, reason: "You exceeded your current quota" }), 0); return; }
    setTimeout(() => this.onmessage?.({ data: JSON.stringify(j.setup ? { setupComplete: {} } : { toolCall: { functionCalls: [{ name: "responder", args: { vejo: "ao vivo", passos: [] } }] } }) }), 0);
  }
  close(): void { this.readyState = 3; }
}
const rota = () => ({ url: "http://x", chave: "k" }), sinal = () => new AbortController().signal;
const dados = (jpg: string) => ({ pedido: "clica no círculo", conversa: [], passos: [], janela: { titulo: "", processo: "", elementos: [] }, jpg, icones: [], apelidos: [] }) as never;
const vistos: string[] = [];
beforeEach(() => { fora.clear(); semCota.clear(); fala = 0; enviados.length = 0; vistos.length = 0; perdoarTodos(); vi.stubGlobal("WebSocket", Soquete); vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => { vistos.push(JSON.parse(o.body).model); return new Response("cheio", { status: 429 }); }); });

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
  it("acabou a cota de um modelo ao vivo: o próximo responde na mesma hora", async () => {
    semCota.add("gemini-live-x");
    const r = await ver("onde?", { type: "object", properties: {} }, "FOTO", sinal(), true, { rota, local: null } as never) as any;
    expect(JSON.stringify(r)).toContain("ao vivo"); expect(enviados.filter((x) => x.setup).at(-1).setup.model).toBe("models/gemini-live-y");
  });
  it("falou em vez de responder: pede de novo, sem castigo", async () => {
    fala = 1;
    const r = await pensar(dados("FOTO"), sinal(), (t) => JSON.parse(t), { rota, local: null } as never) as any;
    expect(r.vejo).toBe("ao vivo"); expect(enviados.filter((x) => x.clientContent)).toHaveLength(2);
  });
  it("insiste em falar: na terceira já é outro modelo, e o da família 2 nunca entra", async () => {
    fala = 2;
    const r = await pensar(dados("FOTO"), sinal(), (t) => JSON.parse(t), { rota, local: null } as never) as any;
    expect(r.vejo).toBe("ao vivo"); const modelos = enviados.filter((x) => x.setup).map((x) => x.setup.model);
    expect(modelos).toContain("models/gemini-live-y"); expect(modelos).not.toContain("models/gemini-2-velho");
  });
  it("o ao vivo também responde outras perguntas, com o esquema delas", async () => {
    await ver("onde?", { type: "object", properties: { x: { type: ["integer", "null"] }, modo: { type: "string", enum: ["a", "b"] } }, required: ["x"] }, "FOTO", sinal(), true, { rota, local: null } as never);
    expect(enviados.find((x) => x.setup?.tools[0].functionDeclarations[0].parameters.properties.modo).setup.tools[0].functionDeclarations[0].parameters).toEqual({ type: "OBJECT", properties: { x: { type: "INTEGER", nullable: true }, modo: { type: "STRING", enum: ["a", "b"] } }, required: ["x"] });
    expect(parametrosDoGemini({ type: "array", items: { type: "number" } })).toEqual({ type: "ARRAY", items: { type: "NUMBER" } });
  });
});
