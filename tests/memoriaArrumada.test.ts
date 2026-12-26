import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp" }, safeStorage: {} }));
vi.mock("electron-store", () => ({ default: class { get(_k: string, d: unknown) { return d; } set() { /* */ } } }));

import { aplicarJuncoes, ehDesfazerArrumacao, horaDeArrumar, lerJuncoes, promptDeArrumar } from "../src/services/memoriaArrumada";

const f = (id: string, text: string, createdAt: number) => ({ id, text, createdAt });
const fatos = [f("a", "gosta de café", 1), f("b", "mora em Cidade A", 2), f("c", "gosta muito de café", 3), f("d", "mudou para Cidade B", 4)];

describe("memória que se arruma (10/12)", () => {
  it("só de madrugada, parado, fora de jogo e uma vez por dia", () => {
    const tres = new Date(2026, 11, 10, 3, 0);
    expect(horaDeArrumar(tres, 30, false, 0)).toBe(true);
    expect(horaDeArrumar(new Date(2026, 11, 10, 14, 0), 30, false, 0)).toBe(false);
    expect(horaDeArrumar(tres, 5, false, 0)).toBe(false);
    expect(horaDeArrumar(tres, 30, true, 0)).toBe(false);
    expect(horaDeArrumar(tres, 30, false, tres.getTime() - 3_600_000)).toBe(false);
  });

  it("lerJuncoes descarta id inventado, id repetido e junção de um só", () => {
    const r = lerJuncoes('```json\n{"juntar":[{"ids":["a","c"],"texto":"gosta muito de café"},{"ids":["c","x"],"texto":"nada"},{"ids":["b"],"texto":"só um"}]}\n```', fatos);
    expect(r).toEqual([{ ids: ["a", "c"], texto: "gosta muito de café" }]);
    expect(lerJuncoes("não é json", fatos)).toEqual([]);
  });

  it("aplicarJuncoes fica no lugar do mais antigo e nada mais some", () => {
    const novos = aplicarJuncoes(fatos, [{ ids: ["b", "d"], texto: "mora em Cidade B" }]);
    expect(novos.map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(novos[1]).toEqual({ id: "b", text: "mora em Cidade B", createdAt: 4 });
  });

  it("o modelo recebe a ordem e a data: sem isso não tinha como saber qual é a mais nova", () => {
    const linhas = promptDeArrumar([f("n", "mudou para Cidade B", Date.UTC(2026, 10, 5, 12)), f("v", "mora em Cidade A", Date.UTC(2026, 1, 3, 12))]).split("\n");
    expect(linhas.slice(-2)).toEqual(["v (03/02/2026): mora em Cidade A", "n (05/11/2026): mudou para Cidade B"]);
  });

  it("o pedido do botão Desfazer é reconhecido", () => {
    expect(ehDesfazerArrumacao("desfaz a arrumação da memória")).toBe(true);
    expect(ehDesfazerArrumacao("desfaz")).toBe(false);
  });
});
