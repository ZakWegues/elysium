import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => ".", getVersion: () => "0" }, shell: {}, BrowserWindow: class {}, session: {}, safeStorage: {}, ipcMain: { on() {}, handle() {} } }));
vi.mock("electron-store", () => ({ default: class { store: Record<string, unknown>; constructor(o?: { defaults?: Record<string, unknown> }) { this.store = { ...(o?.defaults ?? {}) }; } get(k: string) { return this.store[k]; } set(k: string, v: unknown) { this.store[k] = v; } } }));

import { avaliarConexoes, LUGAR_NO_PC, marcarDesde, type FatosConexoes } from "../src/services/conexoes";

const bem: FatosConexoes = {
  servidor: { ouvindo: true, erro: null }, celulares: 1,
  ponte: { configurada: true, ligada: true, conectada: true },
  groq: { chave: true, ok: 12 }, gemini: { chave: true, ok: 1 }, openrouter: { chave: true, ok: 0 },
  spotify: true, clima: null,
  classroom: { conectado: true, lido: "Lido às 10:00" }, nsa: { entrou: true, lido: "" },
};
const linha = (f: Partial<FatosConexoes>, id: string) => avaliarConexoes({ ...bem, ...f }).find((c) => c.id === id)!;

describe("conexões", () => {
  it("tudo funcionando: nove linhas, nenhuma pede conserto", () => {
    const c = avaliarConexoes(bem);
    expect(c).toHaveLength(9);
    expect(c.every((x) => x.estado === "ok" && !x.resolver)).toBe(true);
    expect(linha({}, "groq").detalhe).toBe("12 respostas hoje");
    expect(linha({}, "gemini").detalhe).toBe("1 resposta hoje");
  });

  it("cota acabada diz a hora da volta e não oferece botão; chave recusada leva à chave", () => {
    const cota = linha({ gemini: { chave: true, ok: 3, fora: { motivo: "cota do dia acabou", volta: "04:00" } } }, "gemini");
    expect(cota).toMatchObject({ estado: "parado", detalhe: "Cota do dia acabou, volta às 04:00" });
    expect(cota.resolver).toBeUndefined();
    expect(linha({ groq: { chave: true, ok: 0, fora: { motivo: "chave recusada", volta: "18:00" } } }, "groq")).toMatchObject({ detalhe: "Chave recusada", resolver: { valor: "chaves" } });
  });

  it("o que nunca foi ligado é desligado, não quebrado", () => {
    expect(linha({ spotify: false }, "spotify")).toMatchObject({ estado: "desligado", resolver: { tipo: "rpc", valor: "spotify.login" } });
    expect(linha({ openrouter: { chave: false, ok: 0 } }, "openrouter").estado).toBe("desligado");
    expect(linha({ ponte: { configurada: false, ligada: false, conectada: false } }, "ponte").resolver).toBeUndefined();
    expect(linha({ ponte: { configurada: true, ligada: true, conectada: false } }, "ponte")).toMatchObject({ estado: "parado", resolver: { valor: "ponte" } });
    expect(linha({ clima: "sem-cidade" }, "clima").estado).toBe("desligado");
    expect(linha({ clima: "sem-rede" }, "clima").estado).toBe("parado");
  });

  it("23/12: o Classroom diz se falta entrar ou configurar, e o que se resolve no PC tem lugar", () => {
    expect(linha({ classroom: { conectado: false, configurado: true, lido: "" } }, "classroom")).toMatchObject({ detalhe: "Falta entrar na conta", resolver: { rotulo: "Entrar" } });
    expect(linha({ classroom: { conectado: false, configurado: false, lido: "" } }, "classroom")).toMatchObject({ detalhe: "Falta configurar", resolver: { rotulo: "Configurar" } });
    // Spotify e clima têm tela própria; todo o resto precisa de um lugar nos Ajustes.
    expect(Object.keys(LUGAR_NO_PC).sort()).toEqual(avaliarConexoes(bem).map((c) => c.id).filter((id) => id !== "spotify" && id !== "clima").sort());
  });

  it("o desde só aparece depois de uma mudança vista", () => {
    const um = marcarDesde([linha({}, "clima")], {}, 1000);
    expect(um.itens[0].desde).toBeUndefined();
    const dois = marcarDesde([linha({ clima: "sem-rede" }, "clima")], um.vistos, 2000);
    expect(dois.itens[0].desde).toBe(2000);
    expect(marcarDesde([linha({ clima: "sem-rede" }, "clima")], dois.vistos, 9000).itens[0].desde).toBe(2000);
  });
});
