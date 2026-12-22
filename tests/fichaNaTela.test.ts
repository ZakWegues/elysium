import { beforeEach, describe, expect, it } from "vitest";
import { duplicarTreino, mudarNaFicha, PREFERENCIAS_PADRAO, renomearTreino } from "../src/compartilhado/academiaExtras";
import { salvarFicha } from "../src/services/academia";
import { copiaAcademia, exercicioDe, exportarCorpo, importarCorpo, importarTreinos, listarTreinos, salvarPreferencias, voltarFichaAnterior } from "../src/services/corpo";

/** 21/12: a ficha editada na tela e as preferências da academia, do jeito que os dois aparelhos mandam. */
describe("editar a ficha na tela", () => {
  beforeEach(() => { importarTreinos([{ nome: "Treino A", exercicios: [exercicioDe("Supino reto com barra"), exercicioDe("Rosca direta com barra")] }, { nome: "Treino B", exercicios: [exercicioDe("Leg press")] }]); });

  it("renomear mantém o id (e o histórico); o duplicado vira outro treino", () => {
    const [a, b] = listarTreinos();
    const dup = duplicarTreino(renomearTreino(listarTreinos(), a!.id, "Peito"), a!.id);
    salvarFicha(dup.treinos);
    const nova = listarTreinos();
    expect(nova).toHaveLength(3);
    expect(nova.find((t) => t.nome === "Peito")!.id).toBe(a!.id);
    expect(nova.find((t) => t.nome === "Treino B")!.id).toBe(b!.id);
    expect(new Set(nova.map((t) => t.id)).size).toBe(3);
  });

  it("troca de nomes entre dois treinos não troca os ids", () => {
    const [a, b] = listarTreinos();
    salvarFicha([{ id: a!.id, nome: "Treino B", exercicios: a!.exercicios }, { id: b!.id, nome: "Treino A", exercicios: b!.exercicios }]);
    expect(listarTreinos().map((t) => [t.id, t.nome])).toEqual([[a!.id, "Treino B"], [b!.id, "Treino A"]]);
  });

  it("séries, repetições e descanso chegam; a ficha de antes volta", () => {
    const [a] = listarTreinos();
    salvarFicha(mudarNaFicha(listarTreinos(), a!.id, 0, { series: 5, reps: "4-6", descanso: 180 }));
    expect(listarTreinos()[0]!.exercicios[0]).toMatchObject({ series: 5, reps: "4–6", descanso: 180 });
    voltarFichaAnterior();
    expect(listarTreinos()[0]!.exercicios[0]!.series).toBe(a!.exercicios[0]!.series);
  });

  it("ficha lida de foto (sem id) continua casando pelo nome", () => {
    const [a] = listarTreinos();
    salvarFicha([{ nome: "treino a", exercicios: [exercicioDe("Supino reto com barra")] }]);
    expect(listarTreinos().map((t) => t.id)).toEqual([a!.id]);
  });
});

describe("biblioteca e preferências", () => {
  it("a cópia leva o catálogo com o que o celular precisa", () => {
    const { biblioteca, preferencias } = copiaAcademia();
    expect(biblioteca!.length).toBeGreaterThan(30);
    expect(biblioteca!.every((x) => x.id && x.nome && x.primarios.length && x.mapa)).toBe(true);
    expect(preferencias).toEqual(PREFERENCIAS_PADRAO);
  });

  it("guarda barra, anilhas e faixas, limpa o que não vale e entra no backup", () => {
    const p = salvarPreferencias({ placas: [20, 10, 7], barras: { "Supino reto com barra": 15 }, alvos: { Peitoral: [8, 16], Costas: [20, 4] } });
    expect(p.placas).toEqual([20, 10]);
    expect(p.barras["Supino reto com barra"]).toBe(15);
    expect(copiaAcademia().preferencias).toEqual(p);
    const bk = exportarCorpo();
    salvarPreferencias(null);
    importarCorpo(bk);
    expect(copiaAcademia().preferencias).toEqual(p);
  });
});
