import * as fs from "node:fs";
import { createRequire } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dados = fs.mkdtempSync(path.join(os.tmpdir(), "elysium-voz-"));
vi.mock("electron", () => ({ app: { getPath: () => dados } }));

// O sherpa de mentira: a transcrição só termina quando o teste manda.
const req = createRequire(import.meta.url);
let terminar: () => void = () => {};
let pedidas = 0;
class Falso {
  createStream() { return { acceptWaveform() {} }; }
  decodeAsync() { pedidas++; return new Promise<void>((ok) => { terminar = ok; }); }
  getResult() { return { text: "oi" }; }
}
const caminho = req.resolve("sherpa-onnx-node");
req.cache[caminho] = { id: caminho, filename: caminho, loaded: true, exports: { OfflineRecognizer: Falso } } as never;

const modelo = path.join(dados, "modelos", "sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8");
fs.mkdirSync(modelo, { recursive: true });
for (const a of ["encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"]) fs.writeFileSync(path.join(modelo, a), "x");

/** 25/12: sair com o Parakeet transcrevendo derrubava o processo (0xc0000409, 5 vezes em 3 dias). */
describe("fechar com a voz trabalhando", () => {
  const audio = new Float32Array(16_000);
  let voz: typeof import("../src/services/parakeet");
  beforeEach(async () => {
    pedidas = 0;
    vi.resetModules();
    vi.spyOn(console, "log").mockImplementation(() => {});
    voz = await import("../src/services/parakeet");
  });

  it("nada em andamento: pode fechar já", async () => {
    expect(await voz.encerrarVoz()).toBe(true);
  });

  it("espera a transcrição que está no meio", async () => {
    const texto = voz.transcreverPcm(audio);
    await vi.waitFor(() => expect(pedidas).toBe(1));
    let fechou = false;
    const fim = voz.encerrarVoz().then((r) => { fechou = true; return r; });
    await new Promise((r) => setTimeout(r, 30));
    expect(fechou).toBe(false);
    terminar();
    expect(await fim).toBe(true);
    expect(await texto).toBe("oi");
  });

  it("passou do prazo: avisa que não parou", async () => {
    void voz.transcreverPcm(audio);
    await vi.waitFor(() => expect(pedidas).toBe(1));
    expect(await voz.encerrarVoz(20)).toBe(false);
  });

  it("depois de encerrar, não começa outra", async () => {
    await voz.encerrarVoz();
    expect(await voz.transcreverPcm(audio)).toBe("");
    expect(pedidas).toBe(0);
  });
});
