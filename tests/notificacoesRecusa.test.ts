import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as http from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-notif-"));
vi.mock("electron", () => ({
  app: { getPath: () => pasta, getVersion: () => "0.0.0-teste", isPackaged: false },
  clipboard: { readText: () => "", writeText: () => {} },
  Notification: class { show() {} }, shell: { openExternal: async () => {} }, BrowserWindow: class {}, ipcMain: { handle() {}, on() {} },
  safeStorage: { isEncryptionAvailable: () => false },
}));

const TOKEN = "token-de-teste";
// Abaixo de 49152: dali para cima o Windows reserva faixas inteiras.
const PORTA = 21_000 + Math.floor(Math.random() * 20_000);
/** Uma conexão por pedido, como o celular. O status, ou "caiu" quando o PC fecha no meio. */
const pedir = (method: string, caminho: string, corpo = "", headers: Record<string, string> = {}) => new Promise<number | "caiu">((ok) => {
  const req = http.request({ host: "127.0.0.1", port: PORTA, path: caminho, method, agent: false, headers: { ...headers, "Content-Length": Buffer.byteLength(corpo) } }, (res) => { res.resume(); ok(res.statusCode ?? 0); });
  req.on("error", () => ok("caiu"));
  req.end(corpo);
});
const mandar = (corpo: string) => pedir("POST", "/api/notificacoes", corpo);

let chave: { id: string; chave: string };
function pacote(): string {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", Buffer.from(chave.chave, "base64"), iv);
  const d = Buffer.concat([c.update(JSON.stringify({ em: Date.now(), itens: [] }), "utf8"), c.final(), c.getAuthTag()]);
  return JSON.stringify({ k: chave.id, iv: iv.toString("base64"), d: d.toString("base64") });
}

beforeAll(async () => {
  chave = (await import("../src/services/notificacoesDoCelular")).novaChave();
  const { startServer, estadoDoServidor } = await import("../src/services/server");
  startServer(TOKEN, async () => "ok", PORTA);
  for (let i = 0; i < 100 && !estadoDoServidor().ouvindo; i++) await new Promise((r) => setTimeout(r, 50));
}, 30_000);

describe("entrega das notificações do celular (25/12)", () => {
  it("rajada do celular de verdade passa inteira, e uma entrega boa zera as recusas", async () => {
    for (let i = 0; i < 19; i++) expect(await mandar("lixo")).toBe(403);
    expect(new Set(await Promise.all(Array.from({ length: 80 }, () => mandar(pacote()))))).toEqual(new Set([200]));
    for (let i = 0; i < 19; i++) expect(await mandar("lixo")).toBe(403);
    expect(await mandar(pacote())).toBe(200);
  }, 20_000);

  it("corpo enorme não é lido", async () => {
    expect([413, "caiu"]).toContain(await mandar("x".repeat(5 * 1024 * 1024)));
    // A fila cheia do celular (200 notificações com 6 mensagens longas) dá perto de 2 MB.
    expect(await mandar("x".repeat(3 * 1024 * 1024))).toBe(403);
  }, 20_000);

  it("quem erra sem parar é barrado, e só nas notificações", async () => {
    let r: number | "caiu" = 0;
    for (let i = 0; i < 25; i++) r = await mandar("lixo");
    expect(r).toBe(429);
    expect(await pedir("GET", "/api/health", "", { Authorization: `Bearer ${TOKEN}` })).toBe(200);
  }, 20_000);
});
