import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ fontes: [] as unknown[], pedido: null as null | { thumbnailSize: { width: number; height: number } }, catalogo: [] as string[], mortos: [] as string[], chave: "teste" }));
vi.mock("electron", () => ({
  app: { getPath: () => process.cwd(), getVersion: () => "0", isPackaged: false },
  screen: { getPrimaryDisplay: () => ({ id: 2, size: { width: 1920, height: 1080 } }), getAllDisplays: () => [{ id: 1, size: { width: 1280, height: 720 } }, { id: 2, size: { width: 1920, height: 1080 } }] },
  desktopCapturer: { getSources: async (p: typeof t.pedido) => { t.pedido = p; return t.fontes; } },
}));
vi.mock("../src/main/config", () => ({ getApiKey: () => t.chave, getConfig: () => ({ visionModel: "olho-velho" }), marcarModeloMorto: (_: string, m: string) => { t.mortos.push(m); } }));
vi.mock("../src/services/catalogoGroq", () => ({ modelosDaGroq: async () => t.catalogo, candidatosDeVisao: (l: string[]) => l }));
vi.mock("../src/services/modos", () => ({ modoAtivo: () => { throw new Error("x"); }, blocoDoModoNaImagem: () => "" }));

const fonte = (id: string, display_id: string, vazia = false) => ({ id, name: id, display_id, thumbnail: { isEmpty: () => vazia, getSize: () => ({ width: 1280, height: 720 }), toJPEG: (q: number) => Buffer.from(`q${q}`) } });
const rede = vi.fn();
const dizer = (content: string) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) });
const modelosPedidos = () => rede.mock.calls.map((c) => (JSON.parse((c[1] as { body: string }).body) as { model: string }).model);

beforeEach(() => {
  Object.assign(t, { fontes: [fonte("tela-a", "2"), fonte("tela-b", "1")], pedido: null, catalogo: [], mortos: [], chave: "teste" });
  rede.mockReset(); vi.stubGlobal("fetch", rede); vi.resetModules();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("ver a tela", () => {
  it("tamanho e qualidade ficam no limite, com a proporção da tela", async () => {
    const { captureScreen } = await import("../src/services/screenCapture");
    const r = await captureScreen({ maxWidth: 99_999, quality: 1 });
    expect(t.pedido?.thumbnailSize).toEqual({ width: 3840, height: 2160 });
    expect(Buffer.from(r.base64, "base64").toString()).toBe("q10");
    expect((await captureScreen({ sourceId: "tela-b" })).sourceId).toBe("tela-b");
  });

  it("tela que não existe, imagem vazia ou nenhuma tela: diz o motivo", async () => {
    const { captureScreen } = await import("../src/services/screenCapture");
    await expect(captureScreen({ sourceId: "z" })).rejects.toThrow(/não encontrada/);
    t.fontes = [fonte("a", "1", true)];
    await expect(captureScreen()).rejects.toThrow(/vazia/);
    t.fontes = [];
    await expect(captureScreen()).rejects.toThrow(/nenhuma tela/);
  });

  it("lista cada tela com o tamanho dela, mesmo sem o número do monitor", async () => {
    const { listScreens } = await import("../src/services/screenCapture");
    expect((await listScreens()).map((s) => [s.id, s.width, s.isPrimary])).toEqual([["tela-a", 1920, true], ["tela-b", 1280, false]]);
    t.fontes = [fonte("a", ""), fonte("b", "")];
    expect((await listScreens()).map((s) => s.width)).toEqual([1280, 1920]);
  });
});

describe("entender a imagem", () => {
  it("o pensamento do modelo nunca chega na fala, nem cortado no meio", async () => {
    const { askAboutImage } = await import("../src/services/vision");
    for (const [bruto, fala] of [["<think>hum</think> Um gato.", "Um gato."], ["Um gato. <think>será que", "Um gato."], ["<think>sem fim", "Não consegui interpretar a imagem."]]) {
      rede.mockResolvedValueOnce(dizer(bruto));
      expect(await askAboutImage("AA", "")).toBe(fala);
    }
  });

  it("modelo que saiu do ar: acha outro, marca o velho e segue com o novo", async () => {
    const { askAboutImage } = await import("../src/services/vision");
    t.catalogo = ["olho-velho", "olho-novo"];
    rede.mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValue(dizer("Um gato."));
    expect(await askAboutImage("AA", "o que é?")).toBe("Um gato.");
    await askAboutImage("AA", "e agora?");
    expect(modelosPedidos()).toEqual(["olho-velho", "olho-novo", "olho-novo"]);
    expect(t.mortos).toEqual(["olho-velho"]);
  });

  it("sem outro modelo, sem chave ou sem rede: erro claro, sem ficar tentando", async () => {
    const { askAboutImage } = await import("../src/services/vision");
    rede.mockResolvedValueOnce({ ok: false, status: 404 });
    await expect(askAboutImage("AA", "")).rejects.toThrow();
    rede.mockRejectedValueOnce(new Error("sem rede"));
    await expect(askAboutImage("AA", "")).rejects.toThrow();
    expect(rede).toHaveBeenCalledTimes(2);
    t.chave = "";
    await expect(askAboutImage("AA", "")).rejects.toThrow();
    expect(rede).toHaveBeenCalledTimes(2);
  });
});
