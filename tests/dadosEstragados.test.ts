import { beforeEach, describe, expect, it } from "vitest";
import Conf from "conf";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { avisoDosEstragados, conferirDados, renovarCopia, textoDosEstragados } from "../src/main/jsonFirme";

/**
 * 26/12: um arquivo de dados cortado, vazio ou com zeros impedia o app de abrir. Aqui cada guardado do
 * app passa pelos três estragos, com o `conf` de verdade (o que o electron-store usa por baixo) abrindo depois.
 */

function fontes(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === "renderer" ? [] : fontes(path.join(dir, e.name))) : e.name.endsWith(".ts") ? [path.join(dir, e.name)] : []);
}
/** Todos os `new Store({ name: "..." })` do código: um guardado novo entra no teste sozinho. */
const GUARDADOS = [...new Set(fontes("src").flatMap((f) => {
  const t = fs.readFileSync(f, "utf8");
  return [...t.matchAll(/new Store<[\s\S]*?>\(\{\s*name: "([\w-]+)"/g)].map((m) => m[1]);
}))].sort();

let pasta = "";
const arq = (n: string) => path.join(pasta, `${n}.json`);
const abrir = (nome: string, defaults: Record<string, unknown> = {}) => new Conf<Record<string, unknown>>({ cwd: pasta, configName: nome, defaults });
const BOM_DE_LER = { primeira: "guardada", dados: [{ id: "1", texto: "a, b" }], ultima: { x: 1 } };
const ESTRAGOS: Record<string, (b: Buffer) => Buffer> = {
  "cortado no meio": (b) => b.subarray(0, Math.floor(b.length / 2)),
  vazio: () => Buffer.alloc(0),
  "com zeros": (b) => Buffer.alloc(b.length),
};

beforeEach(() => { pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-estragado-")); });

describe("arquivo de dados estragado não impede o app de abrir", () => {
  it("o teste enxerga os guardados do app", () => {
    expect(GUARDADOS.length).toBeGreaterThan(45);
    for (const n of ["elysium-config", "aparelhos-tokens", "chat-sessions", "memory", "reminders", "jogos-tempo"]) expect(GUARDADOS).toContain(n);
  });

  for (const [como, estragar] of Object.entries(ESTRAGOS)) {
    it.each(GUARDADOS)(`${como}: %s volta da cópia boa, e o estragado fica guardado`, (nome) => {
      abrir(nome).store = BOM_DE_LER;
      conferirDados(pasta);
      const ruim = estragar(fs.readFileSync(arq(nome)));
      fs.writeFileSync(arq(nome), ruim);
      expect(() => abrir(nome)).toThrow(); // o defeito: era aqui que o app morria
      conferirDados(pasta);
      expect(abrir(nome, { nova: 1 }).store).toEqual({ ...BOM_DE_LER, nova: 1 });
      const guardados = fs.readdirSync(path.join(pasta, "estragados")).filter((n) => n.startsWith(nome));
      expect(guardados).toHaveLength(1);
      expect(fs.readFileSync(path.join(pasta, "estragados", guardados[0])).equals(ruim)).toBe(true);
      expect(avisoDosEstragados(pasta)?.corpo).toMatch(/Voltou da última cópia boa/);
      expect(avisoDosEstragados(pasta)).toBeNull(); // avisa uma vez só
    });
  }

  it("sem cópia nenhuma, começa do zero, guarda o velho e avisa", () => {
    fs.writeFileSync(arq("tarefas"), "");
    conferirDados(pasta);
    expect(abrir("tarefas", { tarefas: [] }).store).toEqual({ tarefas: [] });
    expect(avisoDosEstragados(pasta)?.corpo).toBe("Sem cópia, começou do zero: tarefas. O arquivo antigo está guardado.");
  });

  it("ajustes cortados e sem cópia: as chaves que ficaram inteiras continuam", () => {
    abrir("elysium-config").store = { apiKey: "chave-a", overrides: { nomeDoUsuario: "x", layout: { order: ["a", "b"] } }, serverToken: "token-b", mcpToken: "token-c" };
    const t = fs.readFileSync(arq("elysium-config"), "utf8");
    fs.writeFileSync(arq("elysium-config"), t.slice(0, t.indexOf("token-c") + 3));
    conferirDados(pasta);
    expect(abrir("elysium-config", { apiKey: "", serverToken: "", mcpToken: "" }).store)
      .toEqual({ apiKey: "chave-a", overrides: { nomeDoUsuario: "x", layout: { order: ["a", "b"] } }, serverToken: "token-b", mcpToken: "" });
    expect(avisoDosEstragados(pasta)?.corpo).toMatch(/Recuperei só uma parte: ajustes e chaves/);
  });

  it("ajustes cortados com cópia: o que mudou depois da cópia e ainda dá para ler ganha dela", () => {
    const c = abrir("elysium-config");
    c.store = { apiKey: "velha", overrides: {}, serverToken: "token" };
    conferirDados(pasta);
    c.set("apiKey", "nova");
    const t = fs.readFileSync(arq("elysium-config"), "utf8");
    fs.writeFileSync(arq("elysium-config"), t.slice(0, t.indexOf("serverToken") + 5) + "\0".repeat(40));
    conferirDados(pasta);
    expect(abrir("elysium-config").store).toEqual({ apiKey: "nova", overrides: {}, serverToken: "token" });
  });

  it("arquivo inteiro não é tocado, e a cópia acompanha o que mudou", () => {
    const c = abrir("memory");
    c.set("facts", ["um"]);
    conferirDados(pasta);
    const antes = fs.statSync(arq("memory")).mtimeMs;
    conferirDados(pasta);
    expect(fs.statSync(arq("memory")).mtimeMs).toBe(antes);
    expect(fs.existsSync(path.join(pasta, "estragados"))).toBe(false);
    c.set("facts", ["um", "dois"]);
    fs.utimesSync(arq("memory"), new Date(), new Date(Date.now() + 5_000));
    conferirDados(pasta);
    expect(JSON.parse(fs.readFileSync(path.join(pasta, "copias-boas", "memory.json"), "utf8"))).toEqual({ facts: ["um", "dois"] });
  });

  it("com BOM do PowerShell: regrava sem ele, sem perder nada", () => {
    fs.writeFileSync(arq("elysium-config"), "\uFEFF" + JSON.stringify({ apiKey: "a" }));
    conferirDados(pasta);
    expect(abrir("elysium-config").store).toEqual({ apiKey: "a" });
    expect(avisoDosEstragados(pasta)).toBeNull();
  });

  it("celular tirado não volta pela cópia velha", () => {
    const c = abrir("aparelhos-tokens");
    c.set("lista", [{ id: "tirado" }]);
    conferirDados(pasta);
    c.set("lista", []);
    renovarCopia(pasta, "aparelhos-tokens.json");
    fs.writeFileSync(arq("aparelhos-tokens"), "");
    conferirDados(pasta);
    expect(abrir("aparelhos-tokens").get("lista")).toEqual([]);
  });

  it("não mexe em pasta, em arquivo que não é .json, nem quebra sem a pasta", () => {
    fs.mkdirSync(path.join(pasta, "x.json"));
    fs.writeFileSync(path.join(pasta, "lume-historico.bin"), "nada");
    conferirDados(pasta);
    expect(fs.readdirSync(pasta).sort()).toEqual(["lume-historico.bin", "x.json"]);
    expect(() => conferirDados(path.join(pasta, "nao-existe"))).not.toThrow();
  });

  it("o recado junta os nomes, sem repetir, em português simples", () => {
    expect(textoDosEstragados("")).toBeNull();
    expect(textoDosEstragados("elysium-config.json|copia\nchat-sessions.json|copia\nseguranca.json|zero\ndespejo.json|zero\n")).toEqual({
      titulo: "Achei dados estragados",
      corpo: "Sem cópia, começou do zero: outros dados do app. Voltou da última cópia boa: ajustes e chaves, conversas. O arquivo antigo está guardado.",
    });
  });
});
