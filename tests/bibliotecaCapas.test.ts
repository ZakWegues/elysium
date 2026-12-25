import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { capaDaSteamNoDisco, capaNoCatalogoDaEpic, tipoDaImagem } from "../src/services/biblioteca/capas";

describe("capas", () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  it("o tipo vem dos bytes, não do nome", () => {
    expect(tipoDaImagem(jpg)).toBe("image/jpeg");
    expect(tipoDaImagem(Buffer.from("<html>".repeat(50)))).toBe(null);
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
