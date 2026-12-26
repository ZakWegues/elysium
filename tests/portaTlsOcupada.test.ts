import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import * as tls from "node:tls";
import { expect, it, vi } from "vitest";

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-tls-"));
vi.mock("electron", () => ({
  app: { getPath: () => pasta, getVersion: () => "0.0.0-teste", isPackaged: false },
  clipboard: { readText: () => "", writeText: () => {} },
  Notification: class { show() {} }, shell: { openExternal: async () => {} }, BrowserWindow: class {}, ipcMain: { handle() {}, on() {} },
  safeStorage: { isEncryptionAvailable: () => false },
}));

const PORTA = 21_000 + Math.floor(Math.random() * 20_000);
const atende = () => new Promise<boolean>((ok) => {
  const s = tls.connect({ host: "127.0.0.1", port: PORTA + 1, rejectUnauthorized: false }, () => { s.destroy(); ok(true); });
  s.on("error", () => ok(false));
});

it("a porta com criptografia ocupada na partida sobe quando o outro programa sai (25/12)", async () => {
  const outro = net.createServer((s) => s.destroy());
  await new Promise<void>((ok) => outro.listen(PORTA + 1, "0.0.0.0", ok));
  // Os 30 s entre as tentativas viram 100 ms.
  const deVerdade = globalThis.setTimeout;
  vi.stubGlobal("setTimeout", ((f: () => void, ms?: number) => deVerdade(f, ms === 30_000 ? 100 : ms)) as typeof setTimeout);
  const avisos = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { startServer } = await import("../src/services/server");
  startServer("token-de-teste", async () => "ok", PORTA);
  await vi.waitFor(() => expect(avisos.mock.calls.flat().join()).toMatch(/TLS na porta/), { timeout: 15_000 });
  expect(await atende()).toBe(false);
  await new Promise((ok) => outro.close(ok));
  await vi.waitFor(async () => expect(await atende()).toBe(true), { timeout: 5_000, interval: 100 });
  expect(avisos.mock.calls.filter((c) => /TLS na porta/.test(String(c[0])))).toHaveLength(1);
  vi.unstubAllGlobals();
}, 30_000);
