import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as fs from "node:fs";
import * as http from "node:http";
import * as os from "node:os";
import * as path from "node:path";

/**
 * 26/12: arquivo grande pelo Wi-Fi lento caía em 120 s mesmo andando. O prazo agora é por falta de
 * progresso. Servidor de verdade, com o prazo encolhido na mesma proporção.
 */
const dados = fs.mkdtempSync(path.join(os.tmpdir(), "ely-lento-"));
vi.mock("electron", () => ({ app: { getPath: () => dados, getVersion: () => "0.0.0-teste", isPackaged: false }, safeStorage: { isEncryptionAvailable: () => false }, ipcMain: { handle() {}, on() {} }, BrowserWindow: class {}, shell: {}, clipboard: {}, Notification: class {} }));

const TOKEN = "token-de-teste";
const PORTA = 21_000 + Math.floor(Math.random() * 20_000);
const { startServer, PRAZO_DO_CORPO } = await import("../src/services/server");
const DE_VERDADE = { ...PRAZO_DO_CORPO };
const anexos = () => { try { return fs.readdirSync(path.join(dados, "mailbox-attachments")); } catch { return []; } };
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Manda `total` bytes em blocos de `bloco`, um a cada `cadaMs`; `pararEm` = fica mudo dali em diante. */
function enviar(metodo: string, caminho: string, total: number, bloco: number, cadaMs: number, pararEm = Infinity): Promise<{ status: number; corpo: string; ms: number }> {
  const t0 = Date.now();
  return new Promise((ok) => {
    let status = 0, corpo = "", enviado = 0;
    const fim = () => { clearInterval(relogio); ok({ status, corpo, ms: Date.now() - t0 }); };
    const req = http.request({ host: "127.0.0.1", port: PORTA, path: caminho, method: metodo, agent: false, headers: { Authorization: `Bearer ${TOKEN}`, "Content-Length": total } }, (res) => {
      status = res.statusCode ?? 0;
      res.on("data", (d) => { corpo += d; }).on("end", fim).on("error", () => {});
    });
    req.on("error", fim);
    const relogio = setInterval(() => {
      if (enviado >= pararEm) return;
      const n = Math.min(bloco, total - enviado);
      enviado += n;
      const pedaco = caminho === "/api/command" ? Buffer.from('{"text":"pense bem"}') : Buffer.alloc(n, 7);
      if (enviado >= total) { clearInterval(relogio); req.end(pedaco); } else req.write(pedaco);
    }, cadaMs);
  });
}

beforeAll(async () => {
  startServer(TOKEN, async () => { await espera(1_000); return "pensei bastante"; }, PORTA);
  await espera(300);
  PRAZO_DO_CORPO.ms = 600;
  PRAZO_DO_CORPO.blocoDoEnvio = 20_000;
});
afterAll(() => { Object.assign(PRAZO_DO_CORPO, DE_VERDADE); });

describe("envio lento do celular", () => {
  it("andando devagar por muito mais que o prazo, chega inteiro", async () => {
    const r = await enviar("PUT", "/api/mailbox/upload?nome=aula.mp4", 300_000, 10_000, 80);
    expect(r.status).toBe(201);
    expect(r.ms).toBeGreaterThan(PRAZO_DO_CORPO.ms * 3);
    expect(anexos()).toHaveLength(1);
    expect(fs.statSync(path.join(dados, "mailbox-attachments", anexos()[0])).size).toBe(300_000);
  }, 20_000);

  it("parou no meio: cai no prazo, com o motivo, e não deixa pedaço no disco", async () => {
    const antes = anexos().length;
    const r = await enviar("PUT", "/api/mailbox/upload?nome=parado.mp4", 300_000, 10_000, 20, 60_000);
    expect(r.status).toBe(408);
    expect(r.corpo).toMatch(/parou no meio/);
    expect(r.ms).toBeLessThan(5_000);
    await espera(400);
    expect(anexos()).toHaveLength(antes);
  }, 20_000);

  it("pingando poucos bytes para segurar a conexão: cai igual", async () => {
    const antes = anexos().length;
    const r = await enviar("PUT", "/api/mailbox/upload?nome=pinga.mp4", 300_000, 10, 20);
    expect(r.status).toBe(408);
    expect(r.ms).toBeLessThan(5_000);
    await espera(400);
    expect(anexos()).toHaveLength(antes);
  }, 20_000);

  it("nas outras rotas o prazo segue sendo do pedido inteiro, mesmo sem o token certo", async () => {
    expect((await enviar("POST", "/api/rpc", 300_000, 10_000, 80)).status).toBe(408);
    const { status, ms } = await enviar("POST", "/rota-que-nao-existe", 300_000, 10_000, 80);
    expect([404, 408]).toContain(status);
    expect(ms).toBeLessThan(5_000);
  }, 20_000);

  it("resposta que demora mais que o prazo não é cortada: o pedido já tinha chegado", async () => {
    const r = await enviar("POST", "/api/command", 20, 20, 1);
    expect(r.status).toBe(200);
    expect(JSON.parse(r.corpo)).toEqual({ reply: "pensei bastante" });
    expect(r.ms).toBeGreaterThan(PRAZO_DO_CORPO.ms);
  });

  it("no app, 120 s, recomeçando a cada 2 MB", () => { expect(DE_VERDADE).toEqual({ ms: 120_000, blocoDoEnvio: 2 * 1024 * 1024 }); });
});
