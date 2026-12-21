import { describe, expect, it } from "vitest";
import { prazosParaHoje } from "../src/services/hoje";

const AGORA = new Date(2026, 11, 16, 10, 0); // quarta, 10h
const DIA = 86_400_000;
const inicio = new Date(2026, 11, 16).getTime();
const item = (id: string, extra = {}) => ({ id, titulo: id, feito: false, secao: "Química", ...extra });

describe("Para hoje (Fase 3): prazos da ETEC", () => {
  it("atrasados de até uma semana, hoje e amanhã, em ordem de prazo", () => {
    const r = prazosParaHoje([
      item("depois", { prazo: inicio + 3 * DIA }),
      item("amanha", { prazo: inicio + DIA + 3600_000 }),
      item("velho", { prazo: inicio - 10 * DIA }),
      item("ontem", { prazo: inicio - DIA }),
      item("hoje", { prazo: inicio + 20 * 3600_000 }),
      item("semPrazo"),
    ], AGORA);
    expect(r.map((x) => x.item)).toEqual(["ontem", "hoje", "amanha"]);
    expect(r[0]).toMatchObject({ materia: "Química", feito: false });
  });
  it("marcado hoje fica (riscado); entregue antes some", () => {
    const r = prazosParaHoje([
      item("marcadoHoje", { prazo: inicio + DIA, feito: true, feitoEm: inicio + 3600_000 }),
      item("entregueOntem", { prazo: inicio + DIA, feito: true, feitoEm: inicio - 3600_000 }),
    ], AGORA);
    expect(r.map((x) => [x.item, x.feito])).toEqual([["marcadoHoje", true]]);
  });
  it("no máximo seis", () => {
    const muitos = Array.from({ length: 9 }, (_, k) => item(`i${k}`, { prazo: inicio + k * 3600_000 }));
    expect(prazosParaHoje(muitos, AGORA)).toHaveLength(6);
  });
});
