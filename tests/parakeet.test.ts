import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import * as os from "node:os";
import * as path from "node:path";
const dados = vi.hoisted(() => ({ pasta: "" }));
vi.mock("electron", () => ({ app: { getPath: () => dados.pasta } }));
import { baixarConferido, garantirModelo, juntar, limparTexto, modeloBaixado, PACOTE, pastaDoModelo } from "../src/services/parakeet";

describe("transcrição local (Parakeet, 13/11)", () => {
  it("o nome dela sai certo", () => {
    expect(limparTexto("L, me explica como funciona.")).toBe("Ely, me explica como funciona.");
    expect(limparTexto("Eli, abre o Spotify")).toBe("Ely, abre o Spotify");
    expect(limparTexto("Elie, me explica")).toBe("Ely, me explica");
    expect(limparTexto("ok Eli abre o chrome")).toBe("ok Ely abre o chrome");
    expect(limparTexto("Lá fora está frio")).toBe("Lá fora está frio");
    expect(limparTexto("o livro do Eli Wallach")).toBe("o livro do Eli Wallach");
  });
  it("tira marcas e espaços sobrando", () => {
    expect(limparTexto("  oi <unk>  tudo   bem ")).toBe("oi tudo bem");
  });
  it("junta pedaços e corta pelos últimos N", () => {
    const a = new Float32Array([1, 2, 3]), b = new Float32Array([4, 5]);
    expect([...juntar([a, b])]).toEqual([1, 2, 3, 4, 5]);
    expect([...juntar([a, b], 4)]).toEqual([2, 3, 4, 5]);
    expect([...juntar([a, b], 2)]).toEqual([4, 5]);
    expect(juntar([]).length).toBe(0);
  });
});

describe("o arquivo do modelo é conferido (26/12)", () => {
  const certo = crypto.randomBytes(300_000);
  const esperado = { tamanho: certo.length, sha256: crypto.createHash("sha256").update(certo).digest("hex") };
  let servidor: http.Server, base = "";
  beforeAll(async () => {
    dados.pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-parakeet-"));
    servidor = http.createServer((req, res) => {
      if (req.url === "/certo") { res.writeHead(200, { "Content-Length": certo.length }); res.end(certo); return; }
      if (req.url === "/trocado") { const b = Buffer.from(certo); b[1000] ^= 1; res.writeHead(200, { "Content-Length": b.length }); res.end(b); return; }
      if (req.url === "/outro-tamanho") { res.writeHead(200, { "Content-Length": 12 }); res.end("doze letras!"); return; }
      if (req.url === "/maior") { res.write(certo); res.end(Buffer.alloc(200_000)); return; } // sem Content-Length
      if (req.url === "/cortado") { res.writeHead(200, { "Content-Length": certo.length }); res.write(certo.subarray(0, 50_000)); setTimeout(() => res.destroy(), 50); return; }
      res.writeHead(404); res.end();
    });
    await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
    base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  });
  afterAll(() => { servidor.close(); fs.rmSync(dados.pasta, { recursive: true, force: true }); });
  const baixar = (de: string) => baixarConferido(base + de, path.join(dados.pasta, "x.tar.bz2"), esperado);

  it("o arquivo do autor passa e chega inteiro", async () => {
    await baixar("/certo");
    expect(fs.readFileSync(path.join(dados.pasta, "x.tar.bz2")).equals(certo)).toBe(true);
  });
  it("um byte trocado, outro tamanho, bytes a mais ou corte no meio: recusa", async () => {
    await expect(baixar("/trocado")).rejects.toThrow(/não é o que o autor publicou/);
    await expect(baixar("/outro-tamanho")).rejects.toThrow(/12 bytes/);
    await expect(baixar("/maior")).rejects.toThrow(/maior/);
    await expect(baixar("/cortado")).rejects.toThrow();
    await expect(baixar("/nada")).rejects.toThrow(/404/);
  });
  it("arquivo trocado lá fora: não instala nem baixa de novo a cada fala", async () => {
    const busca = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("outra coisa", { headers: { "content-length": "11" } }));
    expect(await garantirModelo()).toBe(false);
    expect(await garantirModelo()).toBe(false);
    expect(busca).toHaveBeenCalledTimes(1);
    expect(modeloBaixado()).toBe(false);
    busca.mockRestore();
  });
  it("modelo já instalado continua valendo, sem baixar nada", async () => {
    const busca = vi.spyOn(globalThis, "fetch");
    fs.mkdirSync(pastaDoModelo(), { recursive: true });
    for (const a of ["encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"]) fs.writeFileSync(path.join(pastaDoModelo(), a), "antigo");
    expect(await garantirModelo()).toBe(true);
    expect(busca).not.toHaveBeenCalled();
    busca.mockRestore();
  });
  it("o resumo fixo tem a forma certa", () => {
    expect(PACOTE.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(PACOTE.tamanho).toBeGreaterThan(400_000_000);
  });
});
