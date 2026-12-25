import { execFile } from "node:child_process";
import * as fs from "node:fs";
import type { AddressInfo } from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { WebSocketServer } from "ws";

/** A trava dentro do caminho de verdade: um Hermes de mentira que consulta o gancho e depois pede licença também. */
const pc = vi.hoisted(() => ({ pasta: "", url: "", config: { cerebro: "elysium", hermesQuando: "sempre" } as Record<string, unknown> }));
vi.mock("electron", () => ({ app: { getPath: () => pc.pasta, getVersion: () => "0" }, shell: {}, clipboard: {}, screen: {}, Notification: class {} }));
vi.mock("../src/main/config", async (original) => ({ ...await original<object>(), getConfig: () => pc.config, getGeminiKey: () => "x", getOpenRouterKey: () => "", nomeDoUsuario: () => "", setOverride: () => {} }));
vi.mock("../src/services/gemini", async (original) => ({ ...await original<object>(), modelosGemini: async () => ({ flash: [], lite: ["m"], pro: [] }), modeloDoHermes: async () => "m" }));
vi.mock("../src/services/hermes/processo", async (original) => {
  const nada = async () => "";
  return {
    ...await original<object>(), acharHermes: () => "hermes", garantirPerfil: nada, garantirMcp: nada, garantirBuscaDoHermes: nada, garantirPerfilDeTelas: nada, rodarHermes: async () => "true",
    lerModeloDoPerfil: async () => ({ provider: "gemini", modelo: "m" }), gravarModeloDoPerfil: nada, lerFilaDoPerfil: async () => [], gravarFilaDoPerfil: nada, encerrarArvore: () => {},
    subirServidor: async () => ({ url: pc.url, porta: 0, filho: { on() {} } }),
  };
});

import { agirViaHermes, ligarTravaDoHermes, tarefaNoHermes } from "../src/services/hermes/cerebro";
import { responderConfirmacao } from "../src/services/confirmacao";

const gancho = (command: string) => new Promise<boolean>((ok) => {
  const f = execFile("python", [path.join(__dirname, "../src/hermes/trava_hermes.py"), pc.pasta], (e) => ok(!e));
  f.stdin!.end(JSON.stringify({ tool_name: "terminal", tool_input: { command } }));
});

let servidor: WebSocketServer;
/** O que aconteceu a cada comando que o agente de mentira tentou: passou no gancho? e o que ouviu ao pedir licença? */
let visto: unknown[] = [];
let comandos: string[] = [];
beforeAll(async () => {
  pc.pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-trava-cer-"));
  servidor = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  await new Promise((ok) => servidor.once("listening", ok));
  pc.url = `ws://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/ws`;
  servidor.on("connection", (ws) => {
    const enviar = (o: object) => ws.send(JSON.stringify({ jsonrpc: "2.0", ...o }));
    const evento = (type: string, payload: object) => enviar({ method: "event", params: { type, session_id: "s1", payload } });
    const esperando = new Map<string, (v: unknown) => void>();
    let n = 0;
    const licenca = (command: string) => new Promise<unknown>((ok) => { const id = `srq-${++n}`; esperando.set(id, ok); enviar({ id, method: "approval", params: { session_id: "s1", command, description: "recursive delete" } }); });
    evento("gateway.ready", {});
    ws.on("message", async (d) => {
      const f = JSON.parse(String(d));
      if (esperando.has(f.id)) { esperando.get(f.id)!(f.result.choice); return; }
      enviar({ id: f.id, result: f.method === "session.create" ? { session_id: "s1", info: {} } : { status: "streaming" } });
      if (f.method !== "prompt.submit") return;
      evento("thinking.delta", {});
      // O Hermes só pede licença por conta própria em alguns, como apagar.
      for (const c of comandos) visto.push(!await gancho(c) ? "barrado" : c.startsWith("rm") ? await licenca(c) : "rodou");
      evento("message.complete", { text: "Pronto.", status: "complete" });
    });
  });
  await ligarTravaDoHermes();
});
afterAll(() => { servidor.close(); });

const tarefa = async (cmds: string[], resposta: boolean) => {
  visto = []; comandos = cmds;
  const perguntas: string[] = [];
  const r = await tarefaNoHermes("arruma a pasta", { etapa: () => {}, sinal: new AbortController().signal, perguntar: async (d) => { perguntas.push(d); return resposta; } });
  return { perguntas, fala: r.fala };
};

it("na tarefa: o comum não pergunta, o perigoso pergunta uma vez só, mesmo com o Hermes pedindo licença atrás", async () => {
  const r = await tarefa(["npm install", "rm -rf a"], true);
  expect(visto).toEqual(["rodou", "once"]);
  expect(r.perguntas).toEqual([expect.stringContaining("rm -rf a")]);
}, 60_000);

it("o sim vale para uma vez: o mesmo comando de novo pergunta de novo", async () => {
  const r = await tarefa(["rm -rf a", "rm -rf a"], true);
  expect(visto).toEqual(["once", "once"]);
  expect(r.perguntas).toHaveLength(2);
}, 60_000);

it("o não barra, e a tarefa segue até o fim", async () => {
  const r = await tarefa(["rm -rf a"], false);
  expect(visto).toEqual(["barrado"]);
  expect(r.fala).toContain("Pronto");
}, 60_000);

it("na conversa a pergunta vem na resposta dela, e o sim dele libera", async () => {
  pc.config.cerebro = "hermes";
  visto = []; comandos = ["rm -rf a"];
  const r = await agirViaHermes("arruma a pasta");
  expect(r).toEqual({ reply: expect.stringContaining("rm -rf a"), pergunta: true });
  expect(await responderConfirmacao("sim")).toBe("Pronto.");
  expect(visto).toEqual(["once"]);
}, 60_000);

it("na conversa, depois do não, o que ele ainda tentar neste pedido é não sem ficar esperando", async () => {
  visto = []; comandos = ["rm -rf a", "rm -rf b"];
  await agirViaHermes("arruma a pasta");
  await responderConfirmacao("não");
  await vi.waitFor(() => expect(visto).toEqual(["barrado", "barrado"]), { timeout: 20_000 });
}, 60_000);

it("sem pedido em andamento ninguém libera", async () => {
  await new Promise((ok) => setTimeout(ok, 200));
  expect(await gancho("rm -rf a")).toBe(false);
  expect(await gancho("npm install")).toBe(true);
}, 60_000);
