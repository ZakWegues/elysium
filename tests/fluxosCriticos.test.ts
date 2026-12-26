import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as http from "node:http";
import * as net from "node:net";
import type { AddressInfo } from "node:net";
import * as os from "node:os";
import * as path from "node:path";

/**
 * 26/12: os fluxos que não podem quebrar calados, com servidor de verdade em porta livre e pasta
 * temporária: parear um celular, chamar o PC com e sem confirmação e atualizar.
 * Abrir com dados vazios está em `scripts/abrir-app.mjs`; a cópia de segurança, em `backupCompleto.test.ts`.
 */
const v = vi.hoisted(() => ({ pasta: "", assinatura: "", abertos: [] as string[] }));
vi.mock("electron", () => ({
  app: { getPath: () => v.pasta, getVersion: () => "1.5.0", isPackaged: true, quit() {} },
  safeStorage: { isEncryptionAvailable: () => false }, ipcMain: { handle() {}, on() {} }, BrowserWindow: class {}, shell: {}, clipboard: {}, Notification: class {},
}));
vi.mock("../src/actions/ps", async (original) => ({ ...(await original<object>()), rodarPs: async () => ({ codigo: 0, saida: v.assinatura, erro: "" }) }));
vi.mock("node:child_process", async (original) => ({
  ...(await original<typeof import("node:child_process")>()),
  execFile: (_p: string, _a: string[], _o: object, fim: (e: Error | null, s: string) => void) => fim(new Error("sem gh"), ""),
  spawn: (arquivo: string) => { v.abertos.push(arquivo); throw new Error("nada abre no teste"); },
}));

v.pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-fluxos-"));
const MESTRE = crypto.randomBytes(32).toString("hex");
const PORTA = 21_000 + Math.floor(Math.random() * 20_000);

const { atenderDaPonte, startServer } = await import("../src/services/server");
const pares = await import("../src/services/aparelhosTokens");
const { assinar } = await import("../src/services/assinatura");

/** A mesma porta vista da rede de casa: o servidor recebe a conexão com o endereço de um celular. */
const pelaRede = net.createServer((s) => {
  Object.defineProperty(s, "remoteAddress", { value: "192.168.0.50" });
  atenderDaPonte(s);
});

interface Resposta { status: number; corpo: { result?: unknown; error?: string } }
function rpc(porta: number, method: string, params: object, cabecalhos: Record<string, string>): Promise<Resposta> {
  const corpo = JSON.stringify({ method, params });
  return new Promise((ok, falha) => {
    const req = http.request({ host: "127.0.0.1", port: porta, path: "/api/rpc", method: "POST", agent: false, headers: { "Content-Length": Buffer.byteLength(corpo), ...cabecalhos } }, (res) => {
      let t = "";
      res.on("data", (d) => { t += d; }).on("end", () => ok({ status: res.statusCode ?? 0, corpo: JSON.parse(t) }));
    });
    req.on("error", falha);
    req.end(corpo);
  });
}
const doCelular = (token: string, method: string, params: object = {}, mais: Record<string, string> = {}) => {
  const s = Math.floor(Date.now() / 1000), nonce = crypto.randomBytes(12).toString("hex");
  return rpc((pelaRede.address() as AddressInfo).port, method, params, { "X-Elysium-Assinatura": `v1:${s}:${nonce}:${assinar(token, "POST", "/api/rpc", s, nonce)}`, ...mais });
};
const doPc = (method: string, params: object = {}, mais: Record<string, string> = {}) => rpc(PORTA, method, params, { Authorization: `Bearer ${MESTRE}`, ...mais });

beforeAll(async () => {
  startServer(MESTRE, async () => "ok", PORTA);
  await new Promise<void>((ok) => pelaRede.listen(0, "127.0.0.1", ok));
  for (let i = 0; i < 100; i++) { if (await doPc("memory.list").then(() => true, () => false)) break; await new Promise((r) => setTimeout(r, 50)); }
});
afterAll(() => { pelaRede.close(); });

describe("parear um celular", () => {
  it("o código do QR vira um celular pareado no primeiro pedido, e tirar ele corta na hora", async () => {
    pares.esquecerPareados();
    const id = pares.idDoQr(), token = pares.tokenDoAparelho(MESTRE, id);
    expect(pares.listarPareados()).toEqual([]);
    expect((await doCelular(token, "memory.list")).status).toBe(200);
    expect(pares.listarPareados().map((a) => a.id)).toEqual([id]);
    expect((await doCelular(token, "aparelho.adotar", { nome: "Meu celular" })).corpo.result).toEqual({ id, proprio: true });
    expect(pares.listarPareados()[0].nome).toBe("Meu celular");
    // O próximo QR é de outro aparelho, e o código usado não vale para dois.
    expect(pares.idDoQr()).not.toBe(id);

    pares.revogar(id);
    expect((await doCelular(token, "memory.list")).status).toBe(401);
    expect((await doCelular(MESTRE, "memory.list")).status).toBe(401);
  });

  it("código inventado, ou de antes de trocar o código do PC, não entra", async () => {
    expect((await doCelular(crypto.randomBytes(32).toString("hex"), "memory.list")).status).toBe(401);
    expect((await doCelular(pares.tokenDoAparelho(crypto.randomBytes(32).toString("hex"), pares.idDoQr()), "memory.list")).status).toBe(401);
    expect(pares.listarPareados()).toEqual([]);
  });
});

describe("pedido que apaga só passa com a confirmação", () => {
  it("sem confirmar nada muda; confirmado, apaga; o cabeçalho com o nome antigo não vale mais", async () => {
    const novo = (await doPc("memory.add", { text: "gosta de café" })).corpo.result as { fact?: { id: string }; id?: string };
    const fatos = async () => ((await doPc("memory.list")).corpo.result as { facts: { id: string; text: string }[] }).facts;
    const id = (await fatos()).find((f) => f.text === "gosta de café")!.id;
    expect(novo).toBeTruthy();

    for (const cab of [{}, { "x-elysium-confirm": "0" }, { "x-neuroaxis-confirm": "1" }]) {
      expect((await doPc("memory.remove", { id }, cab as Record<string, string>)).status).toBe(403);
      expect((await fatos()).some((f) => f.id === id)).toBe(true);
    }
    expect((await doPc("memory.remove", { id }, { "x-elysium-confirm": "1" })).status).toBe(200);
    expect((await fatos()).some((f) => f.id === id)).toBe(false);
  });

  it("sem código, método que não existe ou corpo torto: recusa com o motivo, sem derrubar", async () => {
    expect((await rpc(PORTA, "memory.list", {}, {})).status).toBe(401);
    expect((await doPc("nao.existe")).status).toBe(404);
    expect((await doPc("memory.remove", {}, { "x-elysium-confirm": "1" })).status).toBe(400);
    expect((await doPc("memory.list")).status).toBe(200);
  });
});

describe("atualizar", () => {
  const INSTALADOR = crypto.randomBytes(200_000);
  const sha = crypto.createHash("sha256").update(INSTALADOR).digest("hex");
  let github: http.Server, base = "", etiqueta = "v1.6.0", cortar = false, downloads = 0;
  let m: typeof import("../src/services/atualizacao");
  const deVerdade = globalThis.fetch;

  beforeAll(async () => {
    // O GitHub de mentira, mas por uma conexão de verdade: o corte acontece no meio do cabo.
    github = http.createServer((req, res) => {
      if (req.url!.includes("/elysium-m/")) { res.end("[]"); return; }
      if (req.url!.includes("/releases?")) {
        res.end(JSON.stringify([{ tag_name: etiqueta, body: "", published_at: "", draft: false, prerelease: false, assets: [{ id: 1, name: `ELYSIUM-Setup-${etiqueta.slice(1)}.exe`, size: INSTALADOR.length, digest: `sha256:${sha}` }] }]));
        return;
      }
      if (req.url!.includes("/assets/")) { res.writeHead(302, { Location: `${base}/arquivo` }); res.end(); return; }
      downloads++;
      res.writeHead(200, { "Content-Length": INSTALADOR.length });
      if (cortar) { res.write(INSTALADOR.subarray(0, 80_000)); setTimeout(() => res.destroy(), 30); } else res.end(INSTALADOR);
    });
    await new Promise<void>((ok) => github.listen(0, "127.0.0.1", ok));
    base = `http://127.0.0.1:${(github.address() as AddressInfo).port}`;
    vi.stubGlobal("fetch", (u: string, o?: RequestInit) => deVerdade(u.replace("https://api.github.com", base), o));
    m = await import("../src/services/atualizacao");
  });
  afterAll(() => { vi.unstubAllGlobals(); github.close(); });
  const verificar = async () => { await m.verificarAtualizacoes(); await m.aguardarDownloads(10_000); return m.estadoAtualizacao(); };
  const noDisco = () => fs.readdirSync(path.join(v.pasta, "atualizacoes"));

  it("versão menor ou igual à que está rodando: nem baixa", async () => {
    for (const t of ["v1.4.9", "v1.5.0"]) {
      etiqueta = t;
      expect((await verificar()).desktop).toBeUndefined();
    }
    expect(downloads).toBe(0);
    expect((await m.instalarAtualizacaoDesktop()).ok).toBe(false);
  });

  it("download cortado no meio: não sobra pedaço e nada abre; depois completa", async () => {
    etiqueta = "v1.6.0"; cortar = true;
    v.assinatura = `UnknownError|${m.ASSINATURAS_ACEITAS[0]}|1.6.0`;
    const e = await verificar();
    expect(e.erro).toMatch(/download do ELYSIUM/);
    expect(e.desktop?.pronto).toBe(false);
    expect(noDisco()).toEqual([]);
    cortar = false;
    expect((await verificar()).desktop?.pronto).toBe(true);
  });

  it("instalador antigo, bem assinado, publicado com etiqueta nova: não rebaixa", async () => {
    etiqueta = "v1.6.1"; v.assinatura = `UnknownError|${m.ASSINATURAS_ACEITAS[0]}|1.4.0`;
    expect((await verificar()).erro).toMatch(/outra versão/);
    expect(noDisco()).toEqual([]);
  });

  it("assinatura de outra pessoa, ou arquivo mexido: some do disco e não abre", async () => {
    for (const [t, assinatura] of [["v1.6.2", "Valid|0000"], ["v1.6.3", `HashMismatch|${m.ASSINATURAS_ACEITAS[0]}|1.6.3`], ["v1.6.4", "NotSigned||1.6.4"]]) {
      etiqueta = t; v.assinatura = assinatura;
      expect((await verificar()).desktop?.pronto).toBe(false);
      expect(noDisco()).toEqual([]);
      expect((await m.instalarAtualizacaoDesktop()).ok).toBe(false);
    }
    expect(v.abertos.filter((a) => /Setup/.test(a))).toEqual([]);
  });
});
