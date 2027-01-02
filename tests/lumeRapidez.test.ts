import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getAppPath: () => "", isPackaged: false, on: () => {} }, nativeImage: {}, safeStorage: {}, BrowserWindow: { getAllWindows: () => [] } }));
vi.mock("../src/main/lume", () => ({ estadoDoLume: () => ({}), SEMPRE_BLOQUEADOS: [] }));
import { telaMudou } from "../src/main/olhoDoLume";
import { FILA, pensar, perdoarTodos } from "../src/services/lume/cerebro";
import { situar } from "../src/services/lume/leitura";
import { miraDoComeco } from "../src/services/lume/regras";
import type { Elemento } from "../src/services/lume/tipos";

const c = (id: number, tipo: string, nome: string, l: number, t: number, w = 60, h = 24): Elemento => ({ id, tipo, nome, l, t, w, h, x: l + w / 2, y: t + h / 2 });

describe("Lume: qual dos botões iguais", () => {
  it("cada Editar leva o que está escrito na linha dele; o que só existe uma vez fica como está", () => {
    const l = [c(0, "Text", "Ana", 20, 100), c(1, "Button", "Editar", 200, 100), c(0, "Text", "Carla", 20, 150), c(2, "Button", "Editar", 200, 150), c(3, "Button", "Salvar", 200, 300)];
    situar(l);
    expect(l[1].perto).toBe('perto de "Ana"'); expect(l[3].perto).toBe('perto de "Carla"'); expect(l[4].perto).toBeUndefined();
  });
  it("cartões lado a lado: vale o título logo acima", () => {
    const l = [c(0, "Text", "Básico", 20, 100), c(1, "Button", "Ver", 20, 150), c(0, "Text", "Médio", 320, 100), c(2, "Button", "Ver", 320, 150)];
    situar(l); expect(l.filter((e) => e.id).map((e) => e.perto)).toEqual(['perto de "Básico"', 'perto de "Médio"']);
  });
  it("sem nada escrito em volta, vale a ordem; ícone sem nome diz onde fica", () => {
    const l = [c(2, "Button", "X", 20, 200), c(1, "Button", "X", 20, 100)];
    situar(l); expect(l.map((e) => e.perto)).toEqual(["2º", "1º"]);
    const i = [c(1, "Button", "botão sem nome", 350, 10, 40, 40)];
    situar(i, { w: 400, h: 900 }); expect(i[0].perto).toBe("no alto, à direita");
  });
});

it("o olho manda imagem nova quando a tela muda, e não pelo cursor de texto piscando", () => {
  const a = new Uint8Array(64 * 36).fill(100), pisca = a.slice(), mudou = a.slice(); pisca[700] = 160; mudou.fill(140, 700, 712);
  expect(telaMudou(a, a)).toBe(false); expect(telaMudou(a, pisca)).toBe(false); expect(telaMudou(a, mudou)).toBe(true); expect(telaMudou(new Uint8Array(), a)).toBe(true);
});

it("a mira sai do pedaço só quando o número já está inteiro, e só para clique", () => {
  const t = '{"vejo":"x","passos":[{"acao":"clicar","id":12,"alvo":"Ok"}]}', ate = (s: string) => t.slice(0, t.indexOf(s) + s.length);
  expect(miraDoComeco(ate('"id":1'))).toBeNull(); expect(miraDoComeco(ate('"id":12'))).toBeNull(); expect(miraDoComeco(ate('"id":12,'))).toBe(12); expect(miraDoComeco(t)).toBe(12);
  expect(miraDoComeco('{"passos":[{"acao":"escrever","id":3,"texto":"a"}')).toBeNull();
  expect(miraDoComeco('{"passos":[{"acao":"clicar","id":null,"alvo":"o azul"},{"acao":"clicar","id":4,')).toBeNull();
});

describe("Lume: a resposta que chega aos poucos", () => {
  const [um, dois] = FILA.pensar.filter((e) => !e.soTexto && e.provedor !== "aovivo"), inteira = '{"vejo":"Início","passos":[{"acao":"clicar","id":7,"alvo":"Ação","fala":"Clicando"}]}';
  const pedaco = (t: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`;
  /** Corta os bytes no meio das linhas e das letras com acento, como a rede faz. */
  const fluxo = (texto: string, corta = 11) => { const b = new TextEncoder().encode(texto); return new ReadableStream<Uint8Array>({ start(s) { for (let i = 0; i < b.length; i += corta) s.enqueue(b.slice(i, i + corta)); s.close(); } }); };
  const nuvem = { rota: () => ({ url: "http://x", chave: "k" }), local: null, fila: { pensar: [um, dois], mirar: [] } } as never;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pedir = (aoMirar: (id: number) => void, conf: any = nuvem) => pensar({ aoMirar, pedido: "x", conversa: [], passos: [], janela: { titulo: "", processo: "", elementos: [] }, jpg: "" } as never, new AbortController().signal, (t) => JSON.parse(String(t)), conf) as Promise<any>;
  beforeEach(() => { perdoarTodos(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("avisa o alvo uma vez, antes do fim, e devolve a resposta inteira", async () => {
    const corpos: { stream?: boolean }[] = [];
    vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => { corpos.push(JSON.parse(o.body)); return new Response(fluxo(inteira.match(/.{1,9}/g)!.map(pedaco).join("") + "data: [DONE]\n\n")); });
    const mira = vi.fn(), r = await pedir(mira);
    expect(corpos[0].stream).toBe(true); expect(mira.mock.calls).toEqual([[7]]); expect(r).toEqual(JSON.parse(inteira));
  });
  it("o modelo do PC manda uma linha JSON por pedaço", async () => {
    vi.stubGlobal("fetch", async () => new Response(fluxo(inteira.match(/.{1,9}/g)!.map((t) => `${JSON.stringify({ message: { content: t } })}\n`).join("") + `${JSON.stringify({ done: true, message: { content: "" } })}`)));
    const mira = vi.fn(), r = await pedir(mira, { rota: () => ({ url: "http://127.0.0.1:1" }), fila: { pensar: [{ provedor: "ollama", modelo: "m" }], mirar: [] }, local: null });
    expect(mira).toHaveBeenCalledWith(7); expect(r.vejo).toBe("Início");
  });
  it("quem fica mudo dá a vez em 1,8 s, sem esperar os 7", async () => {
    vi.useFakeTimers(); const vistos: string[] = [];
    vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => { const { model } = JSON.parse(o.body); vistos.push(model); return new Response(model === um.modelo ? new ReadableStream({}) : fluxo(pedaco(inteira))); });
    const p = pedir(() => {}); await vi.advanceTimersByTimeAsync(1700); expect(vistos).toEqual([um.modelo]);
    await vi.advanceTimersByTimeAsync(300); expect((await p).vejo).toBe("Início"); expect(vistos).toEqual([um.modelo, dois.modelo]);
  });
});
