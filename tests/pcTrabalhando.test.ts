import { describe, expect, it, vi } from "vitest";
import { criarPcTrabalhando } from "../src/services/pcTrabalhando";

describe("o PC trabalhando na Hyper Island do celular (08/12)", () => {
  it("manda o estado, e o fim só uma vez (no turno ocioso ou 15 s sem novidade)", () => {
    vi.useFakeTimers();
    const enviados: (string | null)[] = [];
    const p = criarPcTrabalhando((t) => enviados.push(t));
    p.fim(); // ocioso sem nada mandado: não manda nada
    p.estado("  Escrevendo…  ");
    p.estado("");
    p.estado("Abrindo o Chrome…");
    vi.advanceTimersByTime(14_000);
    expect(enviados).toEqual(["Escrevendo…", "Abrindo o Chrome…"]);
    vi.advanceTimersByTime(2_000);
    expect(enviados).toEqual(["Escrevendo…", "Abrindo o Chrome…", null]);
    p.fim();
    expect(enviados.length).toBe(3);
    vi.useRealTimers();
  });
});
