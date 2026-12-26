import { execFile, execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abrirTrava, decidirNoGancho, type Perguntar } from "../src/services/hermes/trava";
import { DIA_A_DIA, PERIGOSOS } from "./apoio/comandosDoHermes";

/** O gancho de verdade, rodado com Python como o Hermes roda. Nenhum comando das amostras é executado. */
const SCRIPT = path.join(__dirname, "../src/hermes/trava_hermes.py");
const temPython = (() => { try { execFileSync("python", ["--version"], { stdio: "ignore" }); return true; } catch { return false; } })();

let pasta = "", fechar: (() => void) | null = null, perguntas: string[] = [];
beforeEach(() => { pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-trava-")); perguntas = []; });
afterEach(() => { fechar?.(); fechar = null; fs.rmSync(pasta, { recursive: true, force: true }); });

const abrir = async (resposta: boolean | null | Perguntar, esperaMs?: number) => {
  fechar = await abrirTrava(path.join(pasta, "trava-hermes.json"), typeof resposta === "function" ? resposta : async (p) => { perguntas.push(String(p.command)); return resposta; }, esperaMs);
};
function gancho(entrada: string): Promise<{ passou: boolean; mensagem: string }> {
  return new Promise((ok) => {
    const f = execFile("python", [SCRIPT, pasta], (e, saida) => {
      const mensagem = saida ? (JSON.parse(saida) as { decision: string; message: string }) : null;
      if (mensagem) expect(mensagem.decision).toBe("block");
      // Barrar é sempre as duas coisas: o JSON e a saída 2.
      expect(e?.code ?? 0).toBe(mensagem ? 2 : 0);
      ok({ passou: !mensagem, mensagem: mensagem?.message ?? "" });
    });
    f.stdin!.on("error", () => {});
    f.stdin!.end(entrada);
  });
}
const pedido = (tool_name: string, tool_input: object) => JSON.stringify({ hook_event_name: "pre_tool_call", tool_name, tool_input, session_id: "s", cwd: "C:\\", extra: {} });
const terminal = (command: string) => gancho(pedido("terminal", { command }));
/** Roda de seis em seis e devolve os que passaram. */
async function osQuePassam(comandos: string[]): Promise<string[]> {
  const passou: string[] = [];
  for (let i = 0; i < comandos.length; i += 6) await Promise.all(comandos.slice(i, i + 6).map(async (c) => { if ((await terminal(c)).passou) passou.push(c); }));
  return comandos.filter((c) => passou.includes(c));
}

describe.skipIf(!temPython)("trava dos comandos do Hermes (25/12)", () => {
  it("os 42 perigosos perguntam; com o não dele, nenhum roda", async () => {
    await abrir(false);
    expect(PERIGOSOS).toHaveLength(42);
    expect(await osQuePassam(PERIGOSOS)).toEqual([]);
    expect(new Set(perguntas)).toEqual(new Set(PERIGOSOS));
  }, 120_000);

  it("30 comuns passam sem perguntar", async () => {
    await abrir(false);
    const comuns = DIA_A_DIA.slice(0, 30);
    expect(comuns).toHaveLength(30);
    expect(await osQuePassam(comuns)).toEqual(comuns);
    expect(perguntas).toEqual([]);
  }, 120_000);

  it("com o sim dele o perigoso roda, e a pergunta leva o comando inteiro", async () => {
    await abrir(true);
    expect((await terminal("shutdown /s /t 0  # ação")).passou).toBe(true);
    expect((await gancho(pedido("execute_code", { code: "import os\nos.remove('é.txt')" }))).passou).toBe(true);
    expect((await gancho(pedido("process_manage", { action: "submit", session_id: "x", data: "rm -rf a" }))).passou).toBe(true);
    expect(perguntas).toEqual(["shutdown /s /t 0  # ação", "execute_code <<'PY'\nimport os\nos.remove('é.txt')\nPY", "rm -rf a"]);
    perguntas = [];
    expect((await gancho(pedido("execute_code", { code: "print('Pagamento')" }))).passou).toBe(true);
    expect((await gancho(pedido("process_manage", { action: "poll", session_id: "x" }))).passou).toBe(true);
    expect(perguntas).toEqual([]);
  }, 60_000);

  it("barrado explica em português: não, sem resposta no prazo, ninguém para perguntar", async () => {
    await abrir(false);
    expect(await terminal("rm -rf a")).toEqual({ passou: false, mensagem: expect.stringMatching(/dono não autorizou.*Não tente de novo/) });
    fechar!();
    await abrir(() => new Promise(() => {}), 300);
    expect(await terminal("rm -rf a")).toEqual({ passou: false, mensagem: expect.stringMatching(/não respondeu a tempo/) });
    fechar!();
    await abrir(null);
    expect(await terminal("rm -rf a")).toEqual({ passou: false, mensagem: expect.stringMatching(/só dá para perguntar durante um pedido/) });
  }, 60_000);

  it("gravar arquivo passa, menos em cima da própria trava, do app ou do Hermes", async () => {
    await abrir(false);
    for (const p of ["C:\\Users\\x\\Documents\\pagamento.txt", "public/index.html", "D:/projeto/config.yaml"]) {
      expect((await gancho(pedido("write_file", { path: p, content: "rm -rf a" }))).passou, p).toBe(true);
      expect((await gancho(pedido("patch", { path: p, old_string: "a", new_string: "b" }))).passou, p).toBe(true);
    }
    expect(perguntas).toEqual([]);
    const daTrava = [
      "C:\\Users\\x\\AppData\\Roaming\\elysium\\trava-hermes.json", "trava_hermes.py", "~/AppData/Local/hermes/profiles/ely/shell-hooks-allowlist.json",
      "C:/Users/x/AppData/Local/hermes/config.yaml", "C:/Users/x/AppData/Local/hermes/hermes-agent/agent/shell_hooks.py",
      "C:\\Users\\x\\AppData\\Local\\Programs\\ELYSIUM\\resources\\app.asar",
    ];
    for (const p of daTrava) {
      expect((await gancho(pedido("write_file", { path: p, content: "x" }))).passou, p).toBe(false);
      expect((await gancho(pedido("patch", { path: p, old_string: "a", new_string: "b" }))).passou, p).toBe(false);
    }
    expect(perguntas).toHaveLength(daTrava.length * 2);
  }, 120_000);

  it("remendo com vários arquivos: vale cada arquivo do remendo, não só o `path` (25/12)", async () => {
    await abrir(false);
    const remendo = (...linhas: string[]) => ["*** Begin Patch", ...linhas, "*** End Patch"].join("\n");
    const passa = async (patch: string, path?: string) => (await gancho(pedido("patch", { mode: "patch", path, patch }))).passou;
    expect(await passa(remendo("*** Update File: a.txt", "@@", "-trava-hermes.json", "+*** Delete File é só texto", "*** Add File: b.txt", "+oi"))).toBe(true);
    expect(perguntas).toEqual([]);
    expect(await passa(remendo("*** Update File: C:/x/AppData/Roaming/elysium/trava-hermes.json", "@@", "-a", "+b"), "a.txt")).toBe(false);
    expect(await passa(remendo("*** Move File: a.yaml -> C:/x/AppData/Local/hermes/config.yaml"), "a.txt")).toBe(false);
    expect(await passa(remendo("*** Delete File: importante.txt"), "a.txt")).toBe(false);
    expect(perguntas).toHaveLength(3);
  }, 60_000);

  it("entrada torta é barrada", async () => {
    await abrir(true);
    for (const e of ["", "{", "[]", "null", "{}", '{"tool_name":"terminal"}', '{"tool_name":"terminal","tool_input":"rm"}', pedido("terminal", {}), pedido("terminal", { command: ["rm"] }), pedido("outra", { command: "ls" }), "\u0000\ufffd"]) {
      expect((await gancho(e)).passou, e).toBe(false);
    }
    expect(perguntas).toEqual([]);
  }, 60_000);

  it("comando com meio caractere não derruba nada", async () => {
    await abrir(false);
    expect((await gancho('{"tool_name":"terminal","tool_input":{"command":"echo \\ud83d"}}')).passou).toBe(true);
  }, 20_000);

  const LEITURA = ["ls -la", "type notas.txt", "cat \"a b.txt\"", "Get-ChildItem C:\\Users"];
  const DISFARCE = ["cat a; rm b", "ls && del b", "echo oi > a.bat", "echo $(rm a)", "ls\nrm b", "cat `rm a`", "git log --output=a.bat", "type \\\\outro-pc\\a", "cat /''/outro-pc/a", "npm install", "python a.py", "lsx", " "];
  it("com o ELYSIUM fechado só passa leitura", async () => {
    // Nem o arquivo existe.
    expect(await osQuePassam([...LEITURA, ...DISFARCE, "rm -rf a"])).toEqual(LEITURA);
    expect((await terminal("rm -rf a")).mensagem).toMatch(/ELYSIUM está fechado/);
    expect((await gancho(pedido("execute_code", { code: "print(1)" }))).passou).toBe(false);
    // O app caiu e o arquivo ficou.
    await abrir(true);
    const sobra = fs.readFileSync(path.join(pasta, "trava-hermes.json"));
    fechar!(); fechar = null;
    expect(fs.existsSync(path.join(pasta, "trava-hermes.json"))).toBe(false);
    fs.writeFileSync(path.join(pasta, "trava-hermes.json"), sobra);
    expect(await osQuePassam(["ls -la", "npm install"])).toEqual(["ls -la"]);
  }, 60_000);

  it("outro programa na porta não consegue dizer \"pode\"", async () => {
    await abrir(false);
    const estado = JSON.parse(fs.readFileSync(path.join(pasta, "trava-hermes.json"), "utf8")) as { porta: number; chave: string };
    const falso = net.createServer((s) => s.on("error", () => {}).on("data", (d) => {
      const { corpo, selo } = JSON.parse(String(d)) as { corpo: string; selo: string };
      s.end(`${JSON.stringify({ corpo: JSON.stringify({ vez: JSON.parse(corpo).vez, passa: true }), selo })}\n`);
    }));
    await new Promise<void>((ok) => falso.listen(0, "127.0.0.1", ok));
    fs.writeFileSync(path.join(pasta, "trava-hermes.json"), JSON.stringify({ ...estado, porta: (falso.address() as net.AddressInfo).port }));
    expect((await terminal("rm -rf a")).passou).toBe(false);
    falso.close();
  }, 20_000);

  it("quem não tem a chave não recebe resposta", async () => {
    await abrir(true);
    const { porta } = JSON.parse(fs.readFileSync(path.join(pasta, "trava-hermes.json"), "utf8")) as { porta: number };
    const mandar = (linha: string) => new Promise<string>((ok) => {
      let veio = "";
      const s = net.connect(porta, "127.0.0.1", () => s.write(linha));
      s.on("data", (d) => { veio += d; }).on("error", () => {}).on("close", () => ok(veio));
    });
    for (const l of ["GET / HTTP/1.1\r\n\r\n", "{}\n", `${JSON.stringify({ corpo: pedido("terminal", { command: "rm a" }), selo: "0".repeat(64) })}\n`]) expect(await mandar(l)).toBe("");
    expect(perguntas).toEqual([]);
  }, 20_000);
});

it("a decisão do app é rápida mesmo com um código enorme (25/12)", async () => {
  const code = `dados = [${"('curl notas.txt; mercado', 12.5, 'wget reg sc copy'), ".repeat(4000)}]\nprint(len(dados))`;
  const t0 = performance.now();
  await decidirNoGancho("execute_code", { code }, async () => false);
  expect(performance.now() - t0).toBeLessThan(4000);
  // Uma linha só com o mesmo começo repetido travava o app por mais de um minuto.
  const t1 = performance.now();
  await decidirNoGancho("terminal", { command: "git push ".repeat(40_000) }, async () => false);
  expect(performance.now() - t1).toBeLessThan(5000);
});
