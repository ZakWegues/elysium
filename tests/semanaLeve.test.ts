import { describe, expect, it } from "vitest";
import { copiaAcademia, listarTreinos, salvarPreferencias, salvarTreinoFeito } from "../src/services/corpo";
import { limparAtivo } from "../src/services/andamento";
import { fichaValida, salvarFicha } from "../src/services/academia";

const DIA = 86400_000, H = 3600_000;
const zero = new Date(); zero.setHours(0, 0, 0, 0);
const feito = (id: string, inicio: number, kg: number) => salvarTreinoFeito({ id, nome: "Treino A", inicio, fim: inicio + H, exercicios: [{ nome: "Supino reto", series: [{ tipo: "normal", kg, reps: 8 }] }] });

describe("semana leve e dupla no PC", () => {
  it("o treino leve entra no histórico e não vira a última vez; o PC e o celular juntam a escolha", () => {
    salvarFicha(fichaValida({ treinos: [{ nome: "Treino A", exercicios: [{ nome: "Supino reto", series: 3, reps: "8", dupla: true }, { nome: "Remada", series: 3, reps: "8" }] }] }));
    feito("t-normal", +zero - 5 * DIA + 10 * H, 60);
    const antes = copiaAcademia().preferencias!;
    salvarPreferencias({ ...antes, leve: +zero - 2 * DIA }, antes);
    feito("t-leve", +zero - DIA + 10 * H, 35);
    const c = copiaAcademia();
    expect(c.historico.map((h) => h.id)).toEqual(["t-leve", "t-normal"]);
    expect(c.exercicios["Supino reto"]!.anterior[0]!.kg).toBe(60);
    // O celular mudou a barra sem saber da semana leve: ela continua.
    expect(salvarPreferencias({ ...antes, barras: { "Supino reto": 15 } }, antes)).toMatchObject({ leve: +zero - 2 * DIA, barras: { "Supino reto": 15 } });
  });
  it("a dupla passa pela ficha e pelo treino aberto", () => {
    expect(listarTreinos()[0]!.exercicios.map((e) => e.dupla)).toEqual([true, undefined]);
    const a = limparAtivo({ id: "t-abcd", nome: "A", inicio: Date.now(), exercicios: [{ nome: "Supino reto", dupla: true, series: [] }, { nome: "Remada", dupla: "sim", series: [] }] });
    expect(a.exercicios.map((e) => e.dupla)).toEqual([true, undefined]);
  });
});
