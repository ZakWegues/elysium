import { describe, expect, it } from "vitest";
import { acharExercicio, descreverRegistro, pedidoDeSeries, recordeDe, ultimoDoExercicio, ultimoDoTreino, exercicioDe, type Registro, type Treino } from "../src/services/corpo";

const treinos: Treino[] = [
  { id: "a", nome: "Treino A", ordem: 0, exercicios: [exercicioDe("Supino reto com barra"), exercicioDe("Crucifixo e voador"), exercicioDe("Tríceps corda")] },
  { id: "b", nome: "Treino B", ordem: 1, exercicios: [exercicioDe("Puxada frente"), exercicioDe("Rosca direta"), exercicioDe("Leg press 45")] },
];
const reg = (exercicio: string, data: string, extra: Partial<Registro> = {}): Registro => ({ id: `${exercicio}${data}`, data, exercicio, series: 4, reps: 10, em: 0, ...extra });

describe("Academia (Fase 4): registro falado", () => {
  it("um exercício, com e sem carga, em vários jeitos de falar", () => {
    expect(pedidoDeSeries("supino 4x10 com 40")).toEqual([{ exercicio: "supino", series: 4, reps: 10, kg: 40 }]);
    expect(pedidoDeSeries("Fiz rosca direta 3 séries de 12 com 14 kg")).toEqual([{ exercicio: "rosca direta", series: 3, reps: 12, kg: 14 }]);
    expect(pedidoDeSeries("abdominal 3x20")).toEqual([{ exercicio: "abdominal", series: 3, reps: 20 }]);
    expect(pedidoDeSeries("leg press 4 x 12 de 120,5 quilos")).toEqual([{ exercicio: "leg press", series: 4, reps: 12, kg: 120.5 }]);
  });
  it("vários na mesma frase; pedaço que não fecha vira um exercício só", () => {
    expect(pedidoDeSeries("supino 4x10 com 40 e tríceps corda 3x15 com 25, rosca 3x12 com 12")?.map((s) => s.exercicio)).toEqual(["supino", "triceps corda", "rosca"]);
    expect(pedidoDeSeries("crucifixo e voador 3x12 com 14")).toEqual([{ exercicio: "crucifixo e voador", series: 3, reps: 12, kg: 14 }]);
  });
  it("o que não é série não vira", () => {
    expect(pedidoDeSeries("corri 20 minutos")).toBeNull();
    expect(pedidoDeSeries("supino 40x10")).toBeNull();
    expect(pedidoDeSeries("qual o treino de hoje")).toBeNull();
  });
  it("acha o exercício da ficha pelo pedaço do nome", () => {
    expect(acharExercicio(treinos, "supino")?.exercicio.nome).toBe("Supino reto com barra");
    expect(acharExercicio(treinos, "triceps corda")?.treino.id).toBe("a");
    expect(acharExercicio(treinos, "puxada")?.exercicio.nome).toBe("Puxada frente");
    expect(acharExercicio(treinos, "rosca")?.treino.id).toBe("b");
    expect(acharExercicio(treinos, "agachamento")).toBeNull();
  });
  it("recorde, último do exercício e último do treino", () => {
    const rs = [
      reg("Supino reto com barra", "2026-12-10", { kg: 40, treinoId: "a" }),
      reg("Tríceps corda", "2026-12-10", { kg: 20, treinoId: "a" }),
      reg("Supino reto com barra", "2026-12-14", { kg: 42, reps: 8, treinoId: "a" }),
      reg("Supino reto com barra", "2026-12-17", { kg: 42, reps: 10, treinoId: "a" }),
      reg("Supino reto com barra", "2026-12-20", { kg: 44, treinoId: "a" }),
    ];
    expect(recordeDe(rs.slice(0, 4), "Supino reto com barra")).toMatchObject({ kg: 42, reps: 10 });
    expect(ultimoDoExercicio(rs, "supino reto com barra", "2026-12-20")).toMatchObject({ data: "2026-12-17" });
    expect(ultimoDoTreino(rs, "a", "2026-12-20")).toMatchObject({ data: "2026-12-17" });
    expect(ultimoDoTreino(rs, "b", "2026-12-20")).toBeNull();
    expect(descreverRegistro({ series: 4, reps: 10, kg: 42.5 })).toBe("4×10 com 42,5 kg");
  });
});

import { fichaValida, fraseDoRegistro } from "../src/services/academia";

describe("Academia (Fase 4): ficha e fala", () => {
  it("ficha do modelo: o que fecha entra, o resto cai", () => {
    const f = fichaValida({ treinos: [
      { nome: "Treino A", exercicios: [{ nome: "Supino reto", series: "4", reps: "8-12", carga: "40 kg" }, { nome: "" }, { nome: "Crucifixo", series: 99 }] },
      { nome: "Vazio", exercicios: [] },
      { exercicios: [{ nome: "Sem treino" }] },
    ] });
    expect(f).toHaveLength(1);
    expect(f[0].exercicios.map((e) => e.nome)).toEqual(["Supino reto", "Crucifixo"]);
    expect(f[0].exercicios[0]).toMatchObject({ series: 4, reps: "8–12", carga: "40 kg", tipo: "composto" });
    expect(f[0].exercicios[1].series).toBe(3); // 99 não vale: fica o padrão
    expect(fichaValida({ nada: 1 })).toEqual([]);
  });
  it("a frase: anotado, recorde e treino marcado", () => {
    const r = { registros: [{ id: "1", data: "d", exercicio: "Supino reto", series: 4, reps: 10, kg: 42.5, em: 0 }], recordes: [{ exercicio: "Supino reto", kg: 42.5, antes: 40 }], marcou: "Treino A" };
    expect(fraseDoRegistro(r)).toBe("Anotado: Supino reto 4×10 com 42,5 kg. Recorde no Supino reto: 42,5 kg (antes 40). Treino A marcado como feito.");
  });
});

describe("Academia: mesmo exercício em dois treinos", () => {
  it("vale o do treino da vez", () => {
    const ts: Treino[] = [
      { id: "b", nome: "Treino B — Quadríceps", ordem: 0, exercicios: [exercicioDe("Leg Press 45° (Máquina)")] },
      { id: "d", nome: "Treino D — Posteriores", ordem: 1, exercicios: [exercicioDe("Cadeira Flexora (Máquina)"), exercicioDe("Leg Press 45° (Máquina)")] },
    ];
    expect(acharExercicio(ts, "leg press")?.treino.id).toBe("b");
    expect(acharExercicio(ts, "leg press", "d")?.treino.id).toBe("d");
    expect(acharExercicio(ts, "leg press 45 maquina", "d")?.treino.id).toBe("d");
  });
});
