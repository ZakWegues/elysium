import { describe, expect, it, vi } from "vitest";
import { somarTempos, type Tempos } from "../src/services/biblioteca/tempo";

const MIN = 60_000, DIA = 86_400_000, T0 = Date.parse("2026-12-25T20:00:00Z");
const sessao = (inicio: number, min: number) => ({ inicio, fim: inicio + min * MIN, ms: min * MIN });
const com = (ms: number, sessoes: ReturnType<typeof sessao>[], ultima = 0) => ({ ms, maior: Math.max(0, ...sessoes.map((s) => s.ms)), ultima, sessoes });

describe("o tempo de jogo na cópia de segurança", () => {
  const veio: Tempos = { desde: T0 - 90 * DIA, aberta: null, jogos: { a: com(100 * 60 * MIN, [sessao(T0 - DIA, 30)], T0 - DIA + 30 * MIN) } };
  it("num PC zerado volta tudo, até o que é velho demais para ter a sessão guardada", () => {
    const r = somarTempos({ desde: null, aberta: null, jogos: {} }, veio, T0);
    expect(r).toEqual(veio);
  });
  it("aqui já tinha tempo: soma só a sessão nova, e importar de novo não muda nada", () => {
    const aqui: Tempos = { desde: T0 - 2 * DIA, aberta: null, jogos: { a: com(200 * 60 * MIN, [sessao(T0 - 2 * DIA, 10)], T0 - 2 * DIA + 10 * MIN) } };
    const um = somarTempos(aqui, veio, T0);
    expect(um.jogos["a"]!.ms).toBe(200 * 60 * MIN + 30 * MIN);
    expect(um.jogos["a"]!.sessoes).toHaveLength(2);
    expect(um.desde).toBe(veio.desde);
    expect(somarTempos(um, veio, T0)).toEqual(um);
  });
  it("arquivo estragado não quebra nem entra", () => {
    const aqui: Tempos = { desde: T0, aberta: null, jogos: {} };
    for (const ruim of [null, 3, "x", { jogos: 1 }, { jogos: { a: null, b: { ms: "9" }, c: { ms: -1, maior: 0, ultima: 0 } } }]) expect(somarTempos(aqui, ruim, T0)).toEqual(aqui);
    expect(somarTempos(aqui, { jogos: { a: { ms: 5, maior: 5, ultima: T0 * 9, sessoes: [null, { inicio: "x" }] } } }, T0).jogos["a"]).toEqual({ ms: 5, maior: 5, ultima: T0, sessoes: [] });
  });
});

describe("favoritos e desejos na cópia de segurança", () => {
  it("vão e voltam, sem repetir e sem trocar o que já está aqui", async () => {
    const pc = async () => { vi.resetModules(); return import("../src/services/biblioteca/estado"); };
    const a = await pc();
    const d = { appid: 10, nome: "Um", imagem: "http://sem-cadeado", alvo: 20, preco: 30, de: 60, desconto: 50, em: 5, sabe: 30 };
    expect(a.importarJogos({ favoritos: ["steam:10", "steam:10", 3 as never], escondidos: ["steam:20"], desejos: [d, { ...d, nome: "Repetido" }, { appid: -1, nome: "Ruim" } as never] })).toBe(2);
    const copia = JSON.parse(JSON.stringify(a.exportarJogos()));
    expect(copia).toMatchObject({ favoritos: ["steam:10"], escondidos: ["steam:20"], desejos: [{ appid: 10, nome: "Um", imagem: null, alvo: 20 }] });
    const b = await pc();
    expect(b.importarJogos(copia)).toBe(2);
    expect(b.exportarJogos()).toEqual(copia);
    expect(b.importarJogos(copia)).toBe(0);
    expect(b.importarJogos({})).toBe(0);
    expect(b.exportarJogos()).toEqual(copia);
  });
});
