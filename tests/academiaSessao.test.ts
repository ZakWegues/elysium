import { describe, expect, it } from "vitest";
import { dataDoCsv, descansoDe, editarFicha, exercicioDe, faixaDeReps, historicoDoCsv, historicoDoExercicio, pedidoDeCarga, pedidoDeExercicioFeito, pedidoDeInicioDeTreino, resumoDoTreino, sugestaoDeCarga, volumeDe, acharTreino, type Registro, type Treino } from "../src/services/corpo";
import { fraseDoResumo } from "../src/services/academia";

const ficha = (): Treino[] => [
  { id: "a", nome: "Treino A — Peito e bíceps", ordem: 0, exercicios: [exercicioDe("Supino Sentado (Máquina)", { series: 3, reps: "10–12", carga: "34 kg", aquecimento: 1 }), exercicioDe("Rosca Scott (Máquina)", { series: 3, reps: "10–12", obs: "Descanso 1:30. Carga leve." })] },
  { id: "b", nome: "Treino B — Quadríceps e panturrilha", ordem: 1, exercicios: [exercicioDe("Leg Press 45° (Máquina)", { series: 3, reps: "10–12", descanso: 120 })] },
];
const reg = (exercicio: string, data: string, reps: number, kg?: number, series = 1): Registro => ({ id: `${exercicio}${data}${reps}${kg}`, data, exercicio, series, reps, kg, em: 0 });

describe("Academia (20/12): pedidos falados", () => {
  it("começar o treino", () => {
    expect(pedidoDeInicioDeTreino("Começa o treino")).toEqual({});
    expect(pedidoDeInicioDeTreino("bora treinar")).toEqual({});
    expect(pedidoDeInicioDeTreino("iniciar o treino B")).toEqual({ nome: "b" });
    expect(pedidoDeInicioDeTreino("comecei a academia")).toEqual({});
    expect(pedidoDeInicioDeTreino("começa a música")).toBeNull();
  });
  it("carga e exercício feito", () => {
    expect(pedidoDeCarga("peguei 45 no supino")).toEqual({ exercicio: "supino", kg: 45 });
    expect(pedidoDeCarga("Peguei 82,5 kg no leg press hoje")).toEqual({ exercicio: "leg press", kg: 82.5 });
    expect(pedidoDeCarga("fiz o leg press com 80")).toEqual({ exercicio: "leg press", kg: 80 });
    expect(pedidoDeExercicioFeito("fiz o leg press")).toEqual({ exercicio: "leg press" });
    expect(pedidoDeExercicioFeito("fiz o treino")).toBeNull();
    expect(pedidoDeExercicioFeito("fiz 3x10")).toBeNull();
  });
});

describe("Academia (20/12): contas", () => {
  it("faixa, descanso, volume", () => {
    expect(faixaDeReps("10–12")).toEqual([10, 12]);
    expect(faixaDeReps("20")).toEqual([20, 20]);
    expect(faixaDeReps("10 min")).toBeNull();
    const [a, b] = ficha();
    expect(descansoDe(a.exercicios[1])).toBe(90);
    expect(descansoDe(b.exercicios[0])).toBe(120);
    expect(descansoDe(exercicioDe("Crucifixo", { obs: "Descanso 2 min." }))).toBe(120);
    expect(descansoDe(exercicioDe("Agachamento"))).toBe(120);
    expect(volumeDe([reg("x", "d", 10, 40, 3), reg("y", "d", 12)])).toBe(1200);
  });
  it("sugestão de carga só quando fechou o topo da faixa em todas as séries", () => {
    const e = exercicioDe("Supino", { series: 3, reps: "10–12" });
    expect(sugestaoDeCarga(e, [reg("s", "d", 12, 34), reg("s", "d", 12, 34), reg("s", "d", 12, 34)])).toBe(36);
    expect(sugestaoDeCarga(e, [reg("s", "d", 12, 34), reg("s", "d", 11, 34), reg("s", "d", 12, 34)])).toBeNull();
    expect(sugestaoDeCarga(e, [reg("s", "d", 12, 80, 3)])).toBe(84);
    expect(sugestaoDeCarga(e, [reg("s", "d", 12, 10, 3)])).toBe(11);
    expect(sugestaoDeCarga(e, [])).toBeNull();
  });
  it("gráfico: a maior carga de cada dia, em ordem", () => {
    const h = historicoDoExercicio([reg("Supino", "2026-12-11", 10, 30), reg("Supino", "2026-12-11", 6, 34), reg("Supino", "2026-12-04", 12, 30), reg("Outro", "2026-12-11", 10, 99)], "supino");
    expect(h).toEqual([{ data: "2026-12-04", kg: 30, reps: 12 }, { data: "2026-12-11", kg: 34, reps: 6 }]);
  });
  it("resumo do treino e a frase", () => {
    const r = resumoDoTreino("Treino A", 0, 52 * 60_000, [reg("Supino", "d", 10, 36, 3), reg("Rosca", "d", 12, 15, 3)], [reg("Supino", "c", 10, 34, 3)], 1400);
    expect(r).toMatchObject({ minutos: 52, series: 6, volume: 1620, exercicios: 2, recordes: [{ exercicio: "Supino", kg: 36 }] });
    expect(fraseDoResumo(r)).toBe("Treino A fechado: 52 min, 6 séries em 2 exercícios, 1.620 kg de volume. 16% a mais que da última vez. Recorde: Supino 36 kg.");
  });
});

describe("Academia (20/12): editar a ficha", () => {
  it("mudar, adicionar, remover, trocar", () => {
    let r = editarFicha(ficha(), { acao: "mudar", exercicio: "supino", series: 4, reps: "8", carga: "36" });
    expect(r.treinos[0].exercicios[0]).toMatchObject({ series: 4, reps: "8", carga: "36 kg" });
    expect(r.frase).toContain("Supino Sentado (Máquina) no Treino A");
    r = editarFicha(r.treinos, { acao: "adicionar", exercicio: "rosca martelo", treino: "A", series: 3, reps: "10-12" });
    expect(r.treinos[0].exercicios.at(-1)).toMatchObject({ nome: "Rosca martelo", series: 3, reps: "10–12", aquecimento: 0 });
    r = editarFicha(r.treinos, { acao: "remover", exercicio: "rosca scott", treino: "treino a" });
    expect(r.treinos[0].exercicios.map((e) => e.nome)).toEqual(["Supino Sentado (Máquina)", "Rosca martelo"]);
    r = editarFicha(r.treinos, { acao: "trocar", exercicio: "leg press", novoNome: "hack machine" });
    expect(r.treinos[1].exercicios[0]).toMatchObject({ nome: "Hack machine", series: 3, reps: "10–12", descanso: 120 });
    expect(() => editarFicha(ficha(), { acao: "remover", exercicio: "agachamento" })).toThrow(/não achei/);
    expect(() => editarFicha(ficha(), { acao: "mudar", exercicio: "supino", treino: "Z" })).toThrow(/não achei o Z/);
  });
  it("acha o treino pelo jeito que ele fala", () => {
    const t = ficha();
    expect(acharTreino(t, "treino A")?.id).toBe("a");
    expect(acharTreino(t, "b")?.id).toBe("b");
    expect(acharTreino(t, "peito e bíceps")?.id).toBe("a");
    expect(acharTreino(t, "B — Quadríceps e panturrilha")?.id).toBe("b");
  });
});

describe("Academia (20/12): histórico importado (CSV)", () => {
  it("datas em português e inglês", () => {
    expect(dataDoCsv("11 dez 2026, 16:04")).toBe(new Date(2026, 11, 11, 16, 4).getTime());
    expect(dataDoCsv("\"3 Feb 2026, 07:30\"")).toBe(new Date(2026, 1, 3, 7, 30).getTime());
    expect(dataDoCsv("lixo")).toBeNull();
  });
  it("séries válidas viram registros; aquecimento e cardio sem reps ficam de fora; treino pelo título", () => {
    const csv = [
      '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"',
      '"A — Peito e bíceps","11 dez 2026, 16:04","11 dez 2026, 17:00","","Supino Sentado (Máquina)","","","0","warmup","20","12","","",""',
      '"A — Peito e bíceps","11 dez 2026, 16:04","11 dez 2026, 17:00","","Supino Sentado (Máquina)","","","1","normal","30","10","","","8"',
      '"A — Peito e bíceps","11 dez 2026, 16:04","11 dez 2026, 17:00","","Supino Sentado (Máquina)","","","2","dropset","30","7","","","9.5"',
      '"A — Peito e bíceps","11 dez 2026, 16:04","11 dez 2026, 17:00","","Esteira","","","0","normal","","","1.35","600",""',
      '"B — Quadríceps e panturrilha","13 dez 2026, 10:00","13 dez 2026, 11:00","","Leg Press 45° (Máquina)","","","0","normal","80","16","","",""',
    ].join("\n");
    const h = historicoDoCsv(csv, ficha());
    expect(h.registros.map((r) => [r.exercicio, r.reps, r.kg, r.treinoId])).toEqual([
      ["Supino Sentado (Máquina)", 10, 30, "a"], ["Supino Sentado (Máquina)", 7, 30, "a"], ["Leg Press 45° (Máquina)", 16, 80, "b"],
    ]);
    expect(h.sessoes.map((s) => [s.treinoId, s.series, s.volume])).toEqual([["a", 2, 510], ["b", 1, 1280]]);
    expect(h.feitos).toEqual([{ data: "2026-12-11", treinoId: "a" }, { data: "2026-12-13", treinoId: "b" }]);
  });
  it("CSV sem as colunas: erro claro", () => {
    expect(() => historicoDoCsv('"date","weight_kg"\n"x","1"', ficha())).toThrow(/colunas/);
  });
});
