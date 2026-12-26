import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { EventEmitter } from "node:events";
import { Writable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 25/12: a atualização com tudo dando errado, numa pasta de mentira. O GitHub é um `fetch` falso e o
 * instalador nunca roda de verdade: o que se confere é o que sobra no disco e se ele SERIA aberto.
 */
const v = vi.hoisted(() => ({
  pasta: "", empacotado: true, abertos: [] as string[], assinatura: "", semEspacoNoMeio: false, livre: 50e9, token: "t", maosEstragado: false,
}));
vi.mock("electron", () => ({ app: { getPath: () => v.pasta, getVersion: () => "1.0.0", get isPackaged() { return v.empacotado; }, quit() {} } }));
vi.mock("../src/main/config", () => ({ getConfig: () => ({}), getGithubToken: () => v.token }));
vi.mock("../src/actions/ps", () => ({ rodarPs: async () => ({ codigo: 0, saida: v.assinatura, erro: "" }) }));
vi.mock("node:child_process", async (original) => ({
  ...(await original<typeof import("node:child_process")>()),
  execFile: (p: string, _a: string[], _o: object, fim: (e: Error | null, s: string) => void) => {
    if (!/maos|powershell/.test(p)) { fim(new Error("sem gh"), ""); return; }
    if (v.maosEstragado) throw new Error("spawn UNKNOWN");
    fim(null, "5\tFalse\tchrome\t0");
  },
  spawn: (arquivo: string) => { v.abertos.push(arquivo); const f = Object.assign(new EventEmitter(), { unref() {} }); setTimeout(() => f.emit("spawn"), 5); return f; },
}));
vi.mock("node:fs", async (original) => {
  const o = await original<typeof import("node:fs")>();
  return {
    ...o,
    createWriteStream: (p: string) => (v.semEspacoNoMeio
      ? new Writable({ highWaterMark: 1, write(_b, _e, cb) { setTimeout(() => cb(Object.assign(new Error("ENOSPC: no space left on device, write"), { code: "ENOSPC" })), 1); } })
      : o.createWriteStream(p)),
    promises: { ...o.promises, statfs: async () => ({ bavail: v.livre, bsize: 1 }) },
  };
});

const INSTALADOR = crypto.randomBytes(300_000);
const sha = (b: Buffer) => crypto.createHash("sha256").update(b).digest("hex");
const APK = Buffer.alloc(1000, 2);
type Entrega = "inteiro" | "cai" | "metade" | "trocado";
let entrega: Entrega = "inteiro", downloads = 0, semRede = false, soltarApk: (() => void) | null = null, apkLento = false;
/** O que o GitHub responde: repositório privado dá 404 a quem chega sem token; `limite` é a recusa por excesso de consultas. */
let privado = false, limite = 0, limiteSoNoArquivo = false, pedidos: { u: string; auth?: string }[] = [];

function corpo(): ReadableStream<Uint8Array> {
  const b = entrega === "trocado" ? Buffer.concat([INSTALADOR.subarray(1), Buffer.from([0])]) : INSTALADOR;
  let i = 0;
  return new ReadableStream({
    pull(c) {
      if (i >= 150_000 && entrega === "cai") { c.error(new TypeError("terminated")); return; }
      if (i >= (entrega === "metade" ? 150_000 : b.length)) { c.close(); return; }
      c.enqueue(b.subarray(i, i += 50_000));
    },
  });
}

let m: typeof import("../src/services/atualizacao");
const noDisco = () => fs.readdirSync(path.join(v.pasta, "atualizacoes"));
const verificar = async () => { await m.verificarAtualizacoes(); await m.aguardarDownloads(5000); return m.estadoAtualizacao(); };

beforeEach(async () => {
  Object.assign(v, { pasta: fs.mkdtempSync(path.join(os.tmpdir(), "ely-atual-")), empacotado: true, assinatura: "", semEspacoNoMeio: false, livre: 50e9, token: "t", maosEstragado: false });
  v.abertos.length = 0;
  entrega = "inteiro"; downloads = 0; semRede = false; soltarApk = null; apkLento = false; privado = false; limite = 0; limiteSoNoArquivo = false; pedidos = [];
  vi.stubGlobal("fetch", vi.fn(async (u: string, o?: { headers?: Record<string, string> }) => {
    pedidos.push({ u, auth: o?.headers?.Authorization });
    if (semRede) throw new TypeError("fetch failed");
    if (limite && u.includes("api.github.com") && (!limiteSoNoArquivo || u.includes("/assets/"))) return new Response("{}", { status: limite, headers: { "x-ratelimit-remaining": "0" } });
    if (privado && u.includes("api.github.com") && !o?.headers?.Authorization) return new Response("{}", { status: 404 });
    if (u.includes("/tags/")) return Response.json({ body: "## Novidades\n- nota da release" });
    if (u.includes("/elysium-m/")) {
      if (!apkLento) return Response.json([]);
      if (u.includes("/releases?")) return Response.json([{ tag_name: "v1.1.0", published_at: "", draft: false, prerelease: false, assets: [{ id: 2, name: "a.apk", size: APK.length }] }]);
      return new Response(new ReadableStream({ start(c) { soltarApk = () => { c.enqueue(APK); c.close(); }; } }));
    }
    if (u.includes("/releases?")) return Response.json([{ tag_name: "v1.1.0", published_at: "", draft: false, prerelease: false, assets: [{ id: 1, name: "ELYSIUM-Setup-1.1.0.exe", size: INSTALADOR.length, digest: `sha256:${sha(INSTALADOR)}` }] }]);
    if (u.includes("/assets/")) return new Response(null, { status: 302, headers: { location: "https://armazem.exemplo/x" } });
    downloads++;
    return new Response(corpo());
  }));
  for (const n of ["log", "warn", "error"] as const) vi.spyOn(console, n).mockImplementation(() => {});
  vi.resetModules();
  m = await import("../src/services/atualizacao");
  v.assinatura = `UnknownError|${m.ASSINATURAS_ACEITAS[0]}|1.1.0`;
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); fs.rmSync(v.pasta, { recursive: true, force: true }); });

describe("atualização com tudo dando errado (25/12)", () => {
  it.each([["cai", /terminated/], ["metade", /incompleto/], ["trocado", /não confere/]] as const)("download que %s: nada fica no disco, nada abre, e a próxima vez completa", async (como, motivo) => {
    entrega = como;
    const e = await verificar();
    expect(e.erro).toMatch(motivo);
    expect(e.desktop).toMatchObject({ pronto: false });
    expect(noDisco()).toEqual([]);
    expect((await m.instalarAtualizacaoDesktop()).ok).toBe(false);
    expect(v.abertos).toEqual([]);
    entrega = "inteiro";
    expect((await verificar()).desktop).toMatchObject({ pronto: true, progresso: 1 });
    expect(sha(fs.readFileSync(m.estadoAtualizacao().desktop!.arquivo))).toBe(sha(INSTALADOR));
  });

  it("o disco enche no meio: não fica preso em 'baixando', e com espaço completa", async () => {
    v.semEspacoNoMeio = true;
    const e = await verificar();
    expect(e.erro).toMatch(/ENOSPC/);
    v.semEspacoNoMeio = false;
    expect((await verificar()).desktop?.pronto).toBe(true);
  });

  it("pouco disco: nem começa a baixar, e diz por quê", async () => {
    v.livre = 200e6;
    expect((await verificar()).erro).toMatch(/pouco espaço no disco/);
    expect(downloads).toBe(0);
  });

  it("o app morreu no meio de um download: o pedaço não vale e sai", async () => {
    fs.mkdirSync(path.join(v.pasta, "atualizacoes"));
    fs.writeFileSync(path.join(v.pasta, "atualizacoes", "ELYSIUM-Setup-1.1.0.exe"), INSTALADOR.subarray(0, 1000));
    fs.writeFileSync(path.join(v.pasta, "atualizacoes", "ELYSIUM-Setup-1.0.9.exe.parcial"), "x");
    expect((await verificar()).desktop?.pronto).toBe(true);
    expect(noDisco()).toEqual(["ELYSIUM-Setup-1.1.0.exe"]);
    expect(fs.statSync(m.estadoAtualizacao().desktop!.arquivo).size).toBe(INSTALADOR.length);
  });

  it("instalador mexido depois de baixado: não abre e some", async () => {
    await verificar();
    v.assinatura = `HashMismatch|${m.ASSINATURAS_ACEITAS[0]}|1.1.0`;
    expect((await m.instalarAtualizacaoDesktop()).ok).toBe(false);
    expect(v.abertos).toEqual([]);
    expect(noDisco()).toEqual([]);
  });

  it("dois pedidos ao mesmo tempo: um download e um instalador só", async () => {
    await Promise.all([m.verificarAtualizacoes(), m.verificarAtualizacoes()]);
    await m.verificarAtualizacoes();
    await m.aguardarDownloads(5000);
    expect(downloads).toBe(1);
    const r = await Promise.all([m.instalarAtualizacaoDesktop(), m.instalarAtualizacaoDesktop()]);
    expect(r.map((x) => x.ok)).toEqual([true, true]);
    expect(v.abertos).toHaveLength(1);
  });

  describe("com o relógio andando", { timeout: 30_000 }, () => {
    beforeEach(() => { vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] }); m.iniciarAtualizacoes({ sair: () => {} }); });
    afterEach(() => { vi.useRealTimers(); });
    const espera = globalThis.setTimeout;
    const retrato = () => JSON.stringify([m.estadoAtualizacao(), downloads, v.abertos, fs.existsSync(path.join(v.pasta, "atualizacoes")) && noDisco()]);
    /** O disco e a rede de mentira andam no relógio de verdade: cada minuto só passa quando tudo sossegou. */
    const passar = async (min: number) => {
      for (let i = 0; i < min; i++) {
        await vi.advanceTimersByTimeAsync(60_000);
        for (let iguais = 0, antes = ""; iguais < 2; iguais = retrato() === antes ? iguais + 1 : 0) { antes = retrato(); await new Promise((ok) => espera(ok, 5)); }
      }
    };

    it("o do PC caiu e o do celular ainda desce: a nova tentativa espera a vez, não se perde", async () => {
      entrega = "cai"; apkLento = true;
      await passar(3);
      expect(downloads).toBe(1);
      entrega = "inteiro";
      await passar(18); soltarApk!(); await passar(20);
      expect(downloads).toBe(2);
      expect(m.estadoAtualizacao().desktop?.pronto).toBe(true);
    });

    it("arquivo que não confere: baixar de novo logo daria no mesmo, fica para a próxima volta", async () => {
      entrega = "trocado";
      await passar(40);
      expect(downloads).toBe(1);
    });

    it("repositório privado e sem token ao ligar (o login demorou): tenta de novo em 15 min", async () => {
      v.token = ""; privado = true;
      await passar(3);
      expect(m.estadoAtualizacao().semToken).toBe(true);
      v.token = "t";
      await passar(17);
      expect(m.estadoAtualizacao().desktop?.pronto).toBe(true);
    });

    it("programa das mãos estragado: a versão nova instala do mesmo jeito", async () => {
      v.maosEstragado = true;
      await passar(5);
      expect(v.abertos).toHaveLength(1);
    });
  });

  it("sem internet na hora de conferir: tenta de novo em 15 min, não em 6 horas", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    try {
      semRede = true;
      m.iniciarAtualizacoes({ sair: () => {} });
      await vi.advanceTimersByTimeAsync(91_000);
      expect(m.estadoAtualizacao().erro).toMatch(/fetch failed/);
      semRede = false;
      await vi.advanceTimersByTimeAsync(15 * 60_000);
      expect(m.estadoAtualizacao().desktop?.versao).toBe("1.1.0");
    } finally { vi.useRealTimers(); }
  });

  describe("sem token e sem login do gh (os repositórios são públicos)", () => {
    beforeEach(() => { v.token = ""; });

    it("consulta, baixa, confere e instala, sem mandar Authorization", async () => {
      const e = await verificar();
      expect(e).toMatchObject({ semToken: false, desktop: { versao: "1.1.0", pronto: true } });
      expect(e.erro).toBeUndefined();
      expect(pedidos.some((p) => p.u.includes("/assets/"))).toBe(true);
      expect(pedidos.every((p) => p.auth === undefined)).toBe(true);
      expect((await m.instalarAtualizacaoDesktop()).ok).toBe(true);
    });

    it("arquivo trocado ou sem a nossa assinatura continua barrado", async () => {
      entrega = "trocado";
      expect((await verificar()).erro).toMatch(/não confere/);
      entrega = "inteiro"; v.assinatura = "Valid|OUTRA";
      expect((await verificar()).desktop?.pronto).toBe(false);
      expect(noDisco()).toEqual([]);
    });

    it("só pede token quando o repositório não existe ou é privado, e o aviso sai quando ele responde", async () => {
      privado = true;
      expect(await verificar()).toMatchObject({ semToken: true, erro: undefined });
      semRede = true;
      expect(await verificar()).toMatchObject({ semToken: false, erro: "fetch failed" });
      semRede = false; v.token = "t";
      expect(await verificar()).toMatchObject({ semToken: false, desktop: { pronto: true } });
    });

    it.each([403, 429])("limite de consultas (%i): fica para mais tarde, sem pedir token e sem perder o que já baixou", async (codigo) => {
      await verificar();
      limite = codigo;
      const e = await verificar();
      expect(e.erro).toMatch(/mais tarde/);
      expect(e).toMatchObject({ semToken: false, desktop: { pronto: true } });
      expect(noDisco()).toHaveLength(1);
    });

    it("limite de consultas só na hora de baixar: diz o mesmo, e depois completa", async () => {
      limite = 403; limiteSoNoArquivo = true;
      expect((await verificar()).erro).toMatch(/mais tarde/);
      limite = 0;
      expect((await verificar()).desktop?.pronto).toBe(true);
    });

    it("as novidades da versão também vêm sem token", async () => {
      expect((await m.novidadesPendentes())?.notas).toContain("nota da release");
      expect((await m.notasDaVersaoAtual()).texto).toContain("nota da release");
    });
  });

  it("com token: vai só para o GitHub, nunca para o armazém dos arquivos", async () => {
    await verificar();
    for (const p of pedidos) expect(p.auth, p.u).toBe(p.u.startsWith("https://api.github.com/") ? "Bearer t" : undefined);
  });
});
