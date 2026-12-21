import { describe, expect, it } from "vitest";
import { anteriorPorSerie, limparTreinoDoCelular, recordeDe, sugestaoDeCarga, treinoDoCelular, volumeDe, type Registro } from "../src/services/corpo";

const H = 3600_000;
const base = Date.UTC(2026, 11, 21, 18);
const treino = () => limparTreinoDoCelular({
  id: "t-abc123", treinoId: "a", nome: "Treino A", inicio: base, fim: base + H,
  exercicios: [
    { nome: "Supino", nota: "banco 3", series: [{ tipo: "aquecimento", kg: 20, reps: 12 }, { kg: 40, reps: 10 }, { tipo: "falha", kg: 40, reps: 8 }] },
    { nome: "Rosca", series: [{ kg: 12, reps: 12 }, { tipo: "drop", kg: 8, reps: 10 }] },
    { nome: "Vazio", series: [] },
  ],
});

describe("21/12: treino feito no celular", () => {
  it("confere o que veio", () => {
    const t = treino();
    expect(t.exercicios.map((e) => e.nome)).toEqual(["Supino", "Rosca"]);
    expect(t.exercicios[0].series[1].tipo).toBe("normal");
    expect(() => limparTreinoDoCelular({ id: "x", inicio: 1, fim: 2, exercicios: [] })).toThrow(/id/);
    expect(() => limparTreinoDoCelular({ id: "t-abc123", inicio: 5, fim: 1, exercicios: [] })).toThrow(/horário/);
    expect(() => limparTreinoDoCelular({ id: "t-abc123", inicio: 1, fim: 2, exercicios: [{ nome: "S", series: [{ reps: 0 }] }] })).toThrow(/repetições/);
    expect(() => limparTreinoDoCelular({ id: "t-abc123", inicio: 1, fim: 2, exercicios: [{ nome: "S", series: [{ reps: 5, kg: 900 }] }] })).toThrow(/carga/);
  });
  it("vira uma linha por série, na ordem, e a sessão sem o aquecimento", () => {
    const { registros, sessao } = treinoDoCelular(treino());
    expect(registros).toHaveLength(5);
    expect(registros.map((r) => r.ordem)).toEqual([1, 2, 3, 1, 2]);
    expect(registros.every((r) => r.treinoFeitoId === "t-abc123" && r.series === 1 && r.treinoId === "a")).toBe(true);
    expect(registros.map((r) => r.em)).toEqual([...registros.map((r) => r.em)].sort((a, b) => a - b));
    expect(registros[0].tipo).toBe("aquecimento");
    expect(registros[1].tipo).toBeUndefined();
    expect(sessao).toMatchObject({ id: "t-abc123", series: 4, volume: 400 + 320 + 144 + 80, exercicios: [{ nome: "Supino", nota: "banco 3" }, { nome: "Rosca" }] });
  });
  it("aquecimento fora de recorde, volume e sugestão", () => {
    const rs = treinoDoCelular(treino()).registros.map((r, i) => ({ ...r, id: String(i) })) as Registro[];
    const comAquecimentoPesado = [...rs, { ...rs[0], id: "z", kg: 100 }];
    expect(recordeDe(comAquecimentoPesado, "Supino")?.kg).toBe(40);
    expect(volumeDe([{ series: 1, reps: 10, kg: 100, tipo: "aquecimento" }])).toBe(0);
    expect(sugestaoDeCarga({ reps: "8–10", series: 2 }, [{ series: 1, reps: 12, kg: 60, tipo: "aquecimento" }, { series: 2, reps: 10, kg: 40 }])).toBe(42);
  });
  it("ANTERIOR: as séries do último treino, série a série", () => {
    const rs = treinoDoCelular(treino()).registros.map((r, i) => ({ ...r, id: String(i) })) as Registro[];
    expect(anteriorPorSerie(rs, "supino", base + 2 * H)).toEqual([{ tipo: "aquecimento", kg: 20, reps: 12 }, { tipo: "normal", kg: 40, reps: 10 }, { tipo: "falha", kg: 40, reps: 8 }]);
    expect(anteriorPorSerie(rs, "Supino", base)).toEqual([]);
    // Registro antigo "3×10 com 30" (voz) vira 3 linhas.
    const antigo: Registro = { id: "v", data: "2026-12-01", exercicio: "Leg", series: 3, reps: 10, kg: 30, em: base - 10 * 24 * H };
    expect(anteriorPorSerie([antigo], "leg", base)).toHaveLength(3);
  });
});
