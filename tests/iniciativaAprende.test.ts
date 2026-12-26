import { beforeEach, describe, expect, it, vi } from "vitest";

const v = vi.hoisted(() => ({ avisos: [] as { op: { actions?: { text: string }[] }; tocar?: (d: { actionIndex: number }, i: number) => void }[] }));
vi.mock("electron", async (original) => ({
  ...(await original<object>()),
  Notification: class {
    static isSupported() { return true; }
    private r: (typeof v.avisos)[number];
    constructor(op: { actions?: { text: string }[] }) { this.r = { op }; v.avisos.push(this.r); }
    on(_e: string, fn: (d: { actionIndex: number }, i: number) => void) { this.r.tocar = fn; }
    show() { /* */ }
  },
}));
vi.mock("../src/services/modoJogo", async (original) => ({ ...(await original<object>()), foraDoJogo: (f: () => void) => f() }));

import { aprender, escolher, GOSTO_MINIMO, oQueAprendi, type EstadoDaIniciativa, type Iniciativa } from "../src/services/iniciativa";
import { notify } from "../src/main/notify";

const as = (h: number) => new Date(2026, 10, 25, h);
const novidade = (assunto: string): Iniciativa => ({ id: `n:${assunto}`, tipo: "novidade", assunto, texto: `Vi algo de ${assunto}`, porque: "você acompanha", peso: 4 });
const chuva: Iniciativa = { id: "w", tipo: "clima", texto: "Vem chuva", porque: "previsão", peso: 5 };
const dentista: Iniciativa = { id: "c", tipo: "compromisso", texto: "Dentista já já", porque: "agenda", peso: 10 };
const vale = (c: Iniciativa[], e: EstadoDaIniciativa, h: number) => escolher(c, e, { agora: as(h), porDia: 4, ocupado: false })?.id ?? null;
let e: EstadoDaIniciativa;
beforeEach(() => { e = { ditas: [], gosto: {} }; v.avisos = []; });

describe("gostei / não gostei ensina assunto e horário", () => {
  it("não gostar de um assunto cala o assunto, não todas as novidades", () => {
    for (let k = 0; k < 2; k++) aprender(e, { tipo: "novidade", assunto: "Futebol", em: as(14).getTime() }, false);
    expect(vale([novidade("futebol")], e, 14)).toBeNull();
    expect(vale([novidade("futebol"), novidade("Cinema")], e, 14)).toBe("n:Cinema");
    expect(e.gosto.novidade!).toBeGreaterThan(GOSTO_MINIMO);
  });

  it("assunto de que ele gosta passa na frente", () => {
    aprender(e, { tipo: "novidade", assunto: "Cinema", em: as(14).getTime() }, true);
    expect(vale([novidade("Ciência"), novidade("Cinema")], e, 14)).toBe("n:Cinema");
  });

  it("não gostar sempre de manhã: de manhã ela cala, à tarde continua; compromisso toca sempre", () => {
    for (const tipo of ["clima", "tarefa", "saudade", "mensagem", "acompanhamento", "clima"] as const) aprender(e, { tipo, em: as(9).getTime() }, false);
    e.gosto = {};
    expect(vale([chuva], e, 10)).toBeNull();
    expect(vale([chuva], e, 15)).toBe("w");
    expect(vale([dentista], e, 10)).toBe("c");
  });

  it("um 'não gostei' só espaça mais naquela parte do dia", () => {
    aprender(e, { tipo: "tarefa", em: as(9).getTime() }, false);
    e.ditas.push({ id: "x", tipo: "tarefa", em: as(14).getTime() - 100 * 60_000 });
    expect(vale([chuva], e, 14)).toBe("w");
    e.ditas = [{ id: "x", tipo: "tarefa", em: as(11).getTime() - 100 * 60_000 }];
    expect(vale([chuva], e, 11)).toBeNull();
  });

  it("mostra o que aprendeu em frases curtas", () => {
    expect(oQueAprendi(e)).toEqual([]);
    aprender(e, { tipo: "novidade", assunto: "Futebol", em: as(9).getTime() }, false);
    aprender(e, { tipo: "novidade", assunto: "Futebol", em: as(9).getTime() }, false);
    expect(oQueAprendi(e)).toEqual(["Não falo mais de futebol", "Falo menos de manhã"]);
  });
});

describe("os botões no aviso do Windows", () => {
  it("vão no aviso dela, e o toque chega; aviso comum não tem botão", () => {
    const toques: number[] = [];
    notify("Ely", "Vem chuva", { rotulos: ["Gostei", "Não gostei"], aoTocar: (n) => toques.push(n) });
    expect(v.avisos[0].op.actions?.map((a) => a.text)).toEqual(["Gostei", "Não gostei"]);
    v.avisos[0].tocar!({ actionIndex: 1 }, 1);
    expect(toques).toEqual([1]);
    notify("Ely", "Oi");
    expect(v.avisos[1].op.actions).toBeUndefined();
  });
});
