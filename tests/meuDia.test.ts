import { beforeEach, describe, expect, it } from "vitest";
import { guardarMeuDia, limparBlocos, meuDia } from "../src/services/meuDia";
import { diaLocal } from "../src/services/hora";

const bloco = (ref: string, hora = "16:00") => ({ ref, tipo: "tarefa", titulo: "Ligar para o dentista", hora, min: 30 });
const HOJE = diaLocal();

describe("o dia montado", () => {
  beforeEach(() => { guardarMeuDia(HOJE, [], Date.now()); });

  it("guarda o de hoje e desmonta com a lista vazia", () => {
    expect(guardarMeuDia(HOJE, [bloco("tarefa:a")], 5e15)?.blocos).toHaveLength(1);
    expect(meuDia("2000-01-01")).toBeNull();
    expect(guardarMeuDia(HOJE, [], 5e15 + 1)).toBeNull();
  });
  it("o que o celular montou ontem, sem internet, não entra hoje; o mais velho não passa por cima do mais novo", () => {
    expect(guardarMeuDia("2000-01-01", [bloco("tarefa:a")], 1, 1)).toBeNull();
    const t = Date.now();
    guardarMeuDia(HOJE, [bloco("tarefa:novo")], t);
    expect(guardarMeuDia(HOJE, [bloco("tarefa:velho")], t - 60_000, t - 60_000)?.blocos[0]!.ref).toBe("tarefa:novo");
  });
  it("só entra o que tem cara de bloco", () => {
    expect(limparBlocos([bloco("tarefa:a"), { ...bloco("x"), hora: "25:00" }, { ...bloco("y"), tipo: "outro" }, null, "z"])).toEqual([bloco("tarefa:a")]);
    expect(limparBlocos("nada")).toEqual([]);
  });
});
