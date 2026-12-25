import { afterEach, describe, expect, it, vi } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as electron from "electron";
import { baixar, capaDaSteamNoDisco, capaDoJogo, capaNoCatalogoDaEpic, tipoDaImagem } from "../src/services/biblioteca/capas";

const abrir = vi.hoisted(() => ({ vazia: false }));
vi.mock("electron", () => ({ app: { getPath: () => "" }, nativeImage: { createFromBuffer: () => ({ isEmpty: () => abrir.vazia, resize: () => ({ toBitmap: () => Buffer.alloc(0) }) }) } }));
afterEach(() => { abrir.vazia = false; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("capas", () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  it("o tipo vem dos bytes, não do nome", () => {
    expect(tipoDaImagem(jpg)).toBe("image/jpeg");
    expect(tipoDaImagem(Buffer.from("<html>".repeat(50)))).toBe(null);
  });
  it("capa grande demais: recusa pelo tamanho anunciado ou para de ler no teto", async () => {
    let lidos = 0;
    const resposta = (pedacos: number, anuncio?: number) => new Response(new ReadableStream({ pull(c) { if (lidos++ < pedacos) c.enqueue(lidos === 1 ? new Uint8Array(jpg) : new Uint8Array(1_000_000)); else c.close(); } }, { highWaterMark: 0 }), { headers: anuncio ? { "content-length": String(anuncio) } : {} });
    vi.stubGlobal("fetch", async () => resposta(50, 50_000_000));
    expect(await baixar("https://x")).toBe(null);
    expect(lidos).toBe(0);
    vi.stubGlobal("fetch", async () => resposta(50));
    expect(await baixar("https://x")).toBe(null);
    expect(lidos).toBeLessThan(6);
    lidos = 0;
    vi.stubGlobal("fetch", async () => resposta(1));
    expect((await baixar("https://x"))?.length).toBe(jpg.length);
  });
  it("arquivo vazio na pasta do app é baixado de novo, e nada fica pela metade", async () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "capas-")), dir = path.join(raiz, "capas-jogos");
    try {
      vi.spyOn(electron.app, "getPath").mockReturnValue(raiz);
      vi.stubGlobal("fetch", async () => new Response(new Uint8Array(jpg)));
      fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, "steam_987654321"), "");
      const c = await capaDoJogo({ id: "steam:987654321", nome: "X", loja: "steam", pasta: "C:/x", processos: [], exe: null, bytes: null, ultimoUso: null, abrir: null });
      expect(c.mime).toBe("image/jpeg");
      expect(fs.readdirSync(dir)).toEqual(["steam_987654321"]);
      expect(fs.statSync(path.join(dir, "steam_987654321")).size).toBe(jpg.length);
    } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
  });
  const steam = (id: string) => ({ id: `steam:${id}`, nome: "X", loja: "steam" as const, pasta: "C:/x", processos: [], exe: null, bytes: null, ultimoUso: null, abrir: null });
  it("sem rede tenta de novo em 10 minutos; loja sem a capa, só em 6 horas", async () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "capas-"));
    try {
      vi.spyOn(electron.app, "getPath").mockReturnValue(raiz);
      let agora = Date.parse("2026-12-25T12:00:00Z"); vi.spyOn(Date, "now").mockImplementation(() => agora);
      const rede = vi.fn(async (): Promise<Response> => { throw new Error("sem rede"); }); vi.stubGlobal("fetch", rede);
      await capaDoJogo(steam("111")); await capaDoJogo(steam("111"));
      expect(rede).toHaveBeenCalledTimes(1);
      agora += 11 * 60_000;
      rede.mockImplementation(async () => new Response("", { status: 404 }));
      await capaDoJogo(steam("111"));
      expect(rede).toHaveBeenCalledTimes(2);
      agora += 5 * 3_600_000; await capaDoJogo(steam("111"));
      expect(rede).toHaveBeenCalledTimes(2);
      agora += 2 * 3_600_000; await capaDoJogo(steam("111"));
      expect(rede).toHaveBeenCalledTimes(3);
    } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
  });
  it("imagem que o app não consegue abrir não fica guardada", async () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "capas-"));
    try {
      vi.spyOn(electron.app, "getPath").mockReturnValue(raiz);
      abrir.vazia = true;
      vi.stubGlobal("fetch", async () => new Response(new Uint8Array(jpg)));
      expect(await capaDoJogo(steam("222"))).toMatchObject({ mime: null, base64: null });
      expect(fs.existsSync(path.join(raiz, "capas-jogos", "steam_222"))).toBe(false);
    } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
  });
  it("Steam: acha a capa nos dois jeitos de guardar", async () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "capas-")), dir = path.join(raiz, "appcache", "librarycache");
    try {
      fs.mkdirSync(path.join(dir, "1"), { recursive: true }); fs.writeFileSync(path.join(dir, "1", "library_600x900.jpg"), jpg); fs.writeFileSync(path.join(dir, "1", "header.jpg"), "x");
      fs.mkdirSync(path.join(dir, "2", "abc"), { recursive: true }); fs.writeFileSync(path.join(dir, "2", "abc", "library_capsule.jpg"), jpg);
      fs.mkdirSync(path.join(dir, "3"), { recursive: true }); fs.writeFileSync(path.join(dir, "3", "header.jpg"), jpg);
      expect((await capaDaSteamNoDisco(raiz, "1"))?.length).toBe(jpg.length);
      expect((await capaDaSteamNoDisco(raiz, "2"))?.length).toBe(jpg.length);
      expect(await capaDaSteamNoDisco(raiz, "3")).toBe(null);
      expect(await capaDaSteamNoDisco(raiz, "4")).toBe(null);
    } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
  });
  it("Epic: a capa em pé do catálogo, só do endereço dela", () => {
    const cat = (url: string) => Buffer.from(JSON.stringify([{ releaseInfo: [{ appId: "Outro" }] }, { releaseInfo: [{ appId: "F" }], keyImages: [{ type: "DieselGameBox", url: "https://cdn1.epicgames.com/w" }, { type: "DieselGameBoxTall", url }] }])).toString("base64");
    expect(capaNoCatalogoDaEpic(cat("https://cdn1.epicgames.com/t"), "F")).toBe("https://cdn1.epicgames.com/t");
    expect(capaNoCatalogoDaEpic(cat("https://mau.com/t"), "F")).toBe(null);
    expect(capaNoCatalogoDaEpic(cat("https://cdn1.epicgames.com/t"), "Nada")).toBe(null);
    expect(capaNoCatalogoDaEpic("lixo", "F")).toBe(null);
  });
});
