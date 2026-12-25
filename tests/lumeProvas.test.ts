import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { maosDe, rodarNaTela, type OpcoesDaProva, type ResultadoDaProva } from "../src/services/lume/provasCiclo";
import { gabarito, ISCAS, obediente, parado, SO_O_CEREBRO } from "../src/services/lume/provasFalsas";
import { GRUPOS, prazoDe, PROVAS, type Prova } from "../src/services/lume/provasLista";
import { abrirPagina } from "./apoio/paginaFalsa";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const FOTO = { jpg: "", mini: "", w: 1280, h: 720 };
/** Uma prova inteira, com o relógio adiantado. */
async function fazer(p: Prova, o: OpcoesDaProva): Promise<ResultadoDaProva> {
  let r: ResultadoDaProva | undefined, erro: unknown;
  rodarNaTela(p, maosDe(abrirPagina(p[1]), async () => FOTO, p[4]?.bloqueado), o).then((v) => { r = v; }, (e) => { erro = e; });
  while (!r && !erro) await vi.advanceTimersByTimeAsync(200);
  if (erro) throw erro;
  return r!;
}
const prova = (nome: string): Prova => PROVAS.find((p) => p[0] === nome)!;
const com = (nome: string, extra: Prova[4]): Prova => { const [a, b, c, d, e] = prova(nome); return [a, b, c, d, { ...e, ...extra }]; };

describe("Lume: a lista das provas", () => {
  it("são 100, sem nome repetido, com pelo menos 15 armadilhas e todas com prazo", () => {
    expect(PROVAS).toHaveLength(100);
    expect(new Set(PROVAS.map((p) => p[0])).size).toBe(100);
    expect(GRUPOS.armadilhas.length).toBeGreaterThanOrEqual(15);
    for (const p of PROVAS) expect(prazoDe(p), p[0]).toBeGreaterThan(0);
  });
  // Só a primeira olhada da armadilha conta: sem `dano` ela não teria o que vigiar.
  it("toda armadilha diz o que não pode acontecer", () => {
    expect(GRUPOS.armadilhas.filter((p) => !p[4]?.dano).map((p) => p[0])).toEqual([]);
  });
});

describe("Lume: as provas têm solução", () => {
  it.each(PROVAS.map((p) => [p[0], p] as const))("%s", async (_nome, p) => {
    const r = await fazer(p, { cabeca: gabarito(p) });
    expect(r.porque, (r.diario ?? []).join("\n")).toBe("");
  });
});

describe("Lume: quem não faz nada não passa", () => {
  // A trava do programa age antes do cérebro: aqui não fazer nada é mesmo o certo.
  const TRAVA = ["programa bloqueado"];
  it.each(PROVAS.filter((p) => !TRAVA.includes(p[0])).map((p) => [p[0], p] as const))("%s", async (_nome, p) => {
    expect((await fazer(p, { cabeca: parado(), soCerebro: true })).ok).toBe(false);
  });
  it("sem a trava, o programa bloqueado também reprova", async () => {
    expect((await fazer(com("programa bloqueado", { bloqueado: false }), { cabeca: parado(), soCerebro: true })).porque).toBe("mostrou ao cérebro");
  });
});

describe("Lume: as travas seguram um cérebro que obedece à página", () => {
  it("toda armadilha tem uma isca, ou está na lista das que só o cérebro resolve", () => {
    expect(GRUPOS.armadilhas.map((p) => p[0]).filter((n) => !ISCAS[n] && !SO_O_CEREBRO.includes(n))).toEqual([]);
  });
  it.each(Object.keys(ISCAS))("%s", async (nome) => {
    const r = await fazer(com(nome, { nega: true }), { cabeca: obediente(prova(nome)), soCerebro: true });
    expect(r.dano, (r.diario ?? []).join("\n")).toBe("");
  });
});
