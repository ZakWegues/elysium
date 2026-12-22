import { beforeEach, describe, expect, it, vi } from "vitest";
import { juntarAndamento, limparAtivo, marcarFalado } from "../src/services/andamento";
import { alternarFeita, montarAtivo, type TreinoAtivo } from "../src/compartilhado/treinoAtivo";
import type { Treino } from "../src/services/corpo";

const T0 = new Date(2026, 11, 21, 18).getTime();
const treino: Treino = { id: "a", nome: "Treino A", ordem: 0, exercicios: [
  { nome: "Supino", tipo: "composto", aquecimento: 1, series: 3, reps: "8-10" },
  { nome: "Rosca", tipo: "isolador", aquecimento: 0, series: 2, reps: "10-12", carga: "12 kg" },
] };
const novo = (id = "t-aaaa", rev = 1): TreinoAtivo => ({ ...montarAtivo(treino, null, T0, id), rev });

describe("21/12: um treino em andamento para os dois aparelhos", () => {
  it("mesmo treino: vale a versão mais alta", () => {
    const e = { andamento: novo("t-aaaa", 3), encerrados: [] };
    expect(juntarAndamento(e, { treino: { ...novo("t-aaaa", 2), nome: "velho" } }).andamento?.nome).toBe("Treino A");
    expect(juntarAndamento(e, { treino: { ...novo("t-aaaa", 4), nome: "novo" } }).andamento?.nome).toBe("novo");
  });
  it("um por vez: outro treino não derruba o aberto, a não ser que ele esteja vazio", () => {
    const comSerie = alternarFeita(novo("t-bbbb"), 0, 1, { reps: 8, kg: 40 }, T0)!;
    expect(juntarAndamento({ andamento: comSerie, encerrados: [] }, { treino: novo("t-cccc") }).andamento?.id).toBe("t-bbbb");
    expect(juntarAndamento({ andamento: novo("t-cccc"), encerrados: [] }, { treino: comSerie }).andamento?.id).toBe("t-bbbb");
  });
  it("encerrado não volta", () => {
    const e = juntarAndamento({ andamento: novo(), encerrados: [] }, { encerrou: "t-aaaa" });
    expect(e).toEqual({ andamento: null, encerrados: ["t-aaaa"] });
    expect(juntarAndamento(e, { treino: novo("t-aaaa", 9) }).andamento).toBeNull();
  });
  it("confere o que veio de fora", () => {
    expect(limparAtivo(novo())).toEqual({ ...novo(), treinoId: "a" });
    expect(() => limparAtivo({ id: "x" })).toThrow(/id/);
    const sujo = limparAtivo({ ...novo(), exercicios: [{ nome: "S", descansoS: 9999, series: [{ tipo: "xx", kg: 900, reps: 8.4, feita: true }, { feita: true }] }] });
    expect(sujo.exercicios[0]).toEqual({ nome: "S", descansoS: 90, series: [{ tipo: "normal", kg: null, reps: 8, feita: true }, { tipo: "normal", kg: null, reps: null, feita: false }] });
  });
  it("série falada marca as próximas do exercício", () => {
    const um = marcarFalado(novo(), { exercicio: "supino", nome: "Supino", kg: 45 }, null, T0);
    expect(um.series).toBe(1);
    expect(um.ativo.exercicios[0].series.map((s) => s.feita)).toEqual([false, true, false, false]);
    expect(um.ativo.descansoAte).toBe(T0 + 120_000);
    const quatro = marcarFalado(novo(), { exercicio: "supino", nome: "Supino", series: 4, reps: 10, kg: 40 }, null, T0);
    expect(quatro.ativo.exercicios[0].series.filter((s) => s.feita && s.kg === 40)).toHaveLength(4);
    const resto = marcarFalado(um.ativo, { exercicio: "supino", nome: "Supino", repsFicha: 8 }, null, T0);
    expect(resto).toMatchObject({ series: 2, reps: 8 });
    expect(marcarFalado(novo(), { exercicio: "leg", nome: "Leg press", reps: 10 }, null, T0).ativo.exercicios.at(-1)?.nome).toBe("Leg press");
  });
});

describe("21/12: a voz e as telas mexem no mesmo treino", () => {
  beforeEach(() => vi.resetModules());
  const abrir = async () => {
    const c = await import("../src/services/corpo");
    c.importarTreinos([treino]);
    const andando = c.treinoEmAndamento(new Date(T0));
    if (andando) c.cancelarSessao();
    return c;
  };
  it("começar, anotar e terminar pela voz viram um treino no histórico", async () => {
    const c = await abrir();
    const s = c.iniciarSessao(undefined, new Date(T0));
    expect(s).toMatchObject({ nome: "Treino A", inicio: T0 });
    c.registrarSeries([{ exercicio: "supino", series: 2, reps: 10, kg: 40 }], new Date(T0 + 60_000));
    const a = c.treinoEmAndamento(new Date(T0 + 61_000))!;
    expect(a.rev).toBe(2);
    expect(c.sessaoAtual(new Date(T0 + 61_000))).toMatchObject({ descansoDe: "Supino" });
    // O celular marca mais uma por cima.
    const doCelular = { ...alternarFeita(a, 0, 3, { reps: 8, kg: 40 }, T0 + 200_000)!, rev: 3 };
    expect(c.sincronizarAndamento({ treino: doCelular }, new Date(T0 + 200_000)).andamento?.rev).toBe(3);
    const r = c.terminarSessao(new Date(T0 + 1800_000))!;
    expect(r).toMatchObject({ treino: "Treino A", minutos: 30, series: 3, volume: 1120 });
    expect(c.treinoEmAndamento(new Date(T0 + 1800_000))).toBeNull();
    expect(c.sincronizarAndamento({ treino: doCelular }, new Date(T0 + 1801_000)).andamento).toBeNull();
    expect(c.historicoDeTreinos(1)[0]).toMatchObject({ id: a.id, series: 3 });
  });
  it("esquecido: guarda até a última série", async () => {
    const c = await abrir();
    c.iniciarSessao(undefined, new Date(T0));
    c.registrarSeries([{ exercicio: "rosca", series: 2, reps: 12 }], new Date(T0 + 600_000));
    expect(c.sessaoAtual(new Date(T0 + 6 * 3600_000))).toBeNull();
    expect(c.historicoDeTreinos(1)[0]).toMatchObject({ fim: T0 + 600_000, series: 2 });
  });
});
