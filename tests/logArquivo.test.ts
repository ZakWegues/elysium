import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mascarar } from "../src/main/logArquivo";

const onde = vi.hoisted(() => ({ pasta: "" }));
vi.mock("electron", () => ({ app: { getPath: () => onde.pasta, getVersion: () => "0.0.0" } }));

describe("log em arquivo — mascarar segredos (bloco 97)", () => {
  it("esconde chave da Groq, tokens de 64 hex e Bearer", () => {
    const token = "a".repeat(32) + "0123456789abcdef0123456789abcdef";
    const s = mascarar(`chave gsk_AbCdEf1234567890XYZ token ${token} header Bearer abcdefghijklmnop.qrs`);
    expect(s).not.toMatch(/gsk_AbCd/);
    expect(s).not.toContain(token);
    expect(s).not.toMatch(/abcdefghijklmnop/);
    expect(s).toContain("gsk_[oculto]");
    expect(s).toContain("[token oculto]");
  });

  it("não mexe em texto comum nem em números curtos", () => {
    expect(mascarar("RAM 65% (10.3 de 15.9 GB) · pid 4821")).toBe("RAM 65% (10.3 de 15.9 GB) · pid 4821");
  });
});

describe("18/12: sessão que terminou sem fechar", async () => {
  const { fraseDaSessaoPerdida } = await import("../src/main/logArquivo");
  it("diz a versão, quando abriu e a última vez que estava viva", () => {
    const inicio = new Date(2026, 11, 18, 18, 34).getTime();
    const f = fraseDaSessaoPerdida({ versao: "2.82.1", inicio, vivoEm: inicio + 3 * 60_000 });
    expect(f).toBe("[sessao] a anterior (2.82.1, aberta às 18:34) terminou sem fechar; viva pela última vez às 18:37");
  });
});

describe("25/12: aviso repetido vira uma linha com a contagem", () => {
  const console0 = { log: console.log, info: console.info, warn: console.warn, error: console.error };
  let log: typeof import("../src/main/logArquivo");
  const arquivo = () => fs.readdirSync(path.join(onde.pasta, "logs")).filter((f) => f.endsWith(".log")).map((f) => fs.readFileSync(path.join(onde.pasta, "logs", f), "utf8")).join("").split("\n").filter((l) => l && !l.includes("[log]"));
  const passar = (ms: number) => vi.advanceTimersByTime(ms);
  /** O lote de 250 ms é gravado em segundo plano: espera a linha chegar ao disco. */
  const noDisco = async (texto: string) => { for (let i = 0; i < 2000 && !arquivo().some((l) => l.includes(texto)); i++) await new Promise((ok) => setImmediate(ok)); };
  beforeEach(async () => {
    onde.pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-log-"));
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 19, 52, 0), toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.resetModules();
    // Calado: o registro embrulha estes, e o teste não precisa ver a saída.
    Object.assign(console, { log() {}, info() {}, warn() {}, error() {} });
    log = await import("../src/main/logArquivo");
    log.iniciarLogEmArquivo();
  });
  afterEach(() => {
    log.gravarLogAgora();
    Object.assign(console, console0);
    vi.useRealTimers();
    fs.rmSync(onde.pasta, { recursive: true, force: true });
  });

  it("o primeiro sai na hora; os outros, contados e com a hora do último", async () => {
    for (let i = 0; i < 5; i++) { console.warn("[ponte] sem internet"); passar(10_000); if (!i) await noDisco("sem internet"); }
    console.log("[ponte] ligada");
    expect(log.ultimasLinhas().filter((l) => l.includes("sem internet"))).toEqual([
      "19:52:00 AVISO [ponte] sem internet",
      "19:52:50 AVISO [ponte] sem internet (mais 4 vezes, a última às 19:52:40)",
    ]);
    passar(1000);
    await noDisco("ligada");
    passar(10 * 60_000);
    await noDisco("mais 4");
    log.gravarLogAgora();
    expect(arquivo()).toEqual([
      "19:52:00 AVISO [ponte] sem internet",
      "19:52:50 INFO [ponte] ligada",
      "20:02:00 AVISO [ponte] sem internet (mais 4 vezes, a última às 19:52:40)",
    ]);
    // Passou o prazo: o próximo é o primeiro de novo.
    console.warn("[ponte] sem internet");
    log.gravarLogAgora();
    expect(arquivo().at(-1)).toBe("20:02:51 AVISO [ponte] sem internet");
  });

  it("fechar o app no meio não perde a contagem; do erro grande, só a primeira linha se repete", async () => {
    const e = new Error("caiu"); e.stack = "Error: caiu\n    at x (a.js:1)";
    for (let i = 0; i < 2; i++) { console.error("[main]", e); passar(5_000); if (!i) await noDisco("a.js:1"); }
    log.gravarLogAgora();
    expect(arquivo()).toEqual(["19:52:00 ERRO [main] Error: caiu", "    at x (a.js:1)", "19:52:10 ERRO [main] Error: caiu (mais 1 vez, a última às 19:52:05)"]);
  });

  it("INFO repetido e avisos diferentes continuam um por linha", () => {
    for (const m of ["a", "a", "b"]) { console.log(`[x] ${m}`); }
    console.warn("[y] 1"); console.warn("[y] 2"); console.error("[y] 1");
    log.gravarLogAgora();
    expect(arquivo()).toHaveLength(6);
  });
});

describe("o diagnóstico colado numa issue não leva dado pessoal", () => {
  it.each([
    ["OpenRouter", "chave sk-or-v1-" + "ab12".repeat(10), "chave sk-[oculto]"],
    ["Tavily", "chave tvly-dev-" + "Ab12".repeat(6), "chave tvly-[oculto]"],
    ["Firecrawl", "chave fc-" + "ab12".repeat(8), "chave fc-[oculto]"],
    ["e-mail", "conta fulano.tal@exemplo.com.br ok", "conta [e-mail] ok"],
    ["pasta do usuário", "abri C:\\Users\\Fulano Tal\\AppData\\x.log e C:/Users/fulano/y", "abri C:\\Users\\[você]\\AppData\\x.log e C:/Users/[você]/y"],
  ])("%s", (_n, entra, sai) => expect(mascarar(entra)).toBe(sai));
  it("frase comum com hífen e arroba solto fica igual", () => {
    for (const x of ["ask-or-tell", "task-list pronta", "às 8 @ casa", "C:\\Windows\\System32"]) expect(mascarar(x)).toBe(x);
  });
  it("mensagem inválida do celular: só o tamanho vai para o registro", () => {
    expect(fs.readFileSync("src/services/server.ts", "utf8")).not.toMatch(/"raw:"/);
  });
});
