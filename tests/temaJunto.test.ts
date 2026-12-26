import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { CORES, FAMILIAS, temaDoCelular, temaParaOCelular } from "../src/services/temaJunto";

const PC = { theme: "basico-elisio", temaModo: "auto", temaJunto: true, temaEm: 100, designInicio: "colorido", designCentral: "colorido", lumeDesign: "galatico" } as never;
const com = (x: object) => ({ ...(PC as object), ...x }) as never;

describe("o mesmo visual no PC e no celular (26/12)", () => {
  it("todo tema que o celular pode mandar existe no PC, e vai e volta igual", () => {
    const paleta = fs.readFileSync(path.join(__dirname, "..", "src", "renderer", "dashboard", "js", "temas-paleta.js"), "utf8");
    for (const familia of FAMILIAS) for (const cor of CORES) {
      const p = temaDoCelular({ familia, cor, em: 200 }, PC, 300);
      expect(new RegExp(`^  "?${p.theme}"?:`, "m").test(paleta), p.theme).toBe(true);
      expect(temaParaOCelular(com(p))).toMatchObject({ familia, cor, em: 200 });
    }
  });

  it("ganha a troca mais nova", () => {
    expect(temaDoCelular({ cor: "neon", em: 99 }, PC, 300)).toEqual({});
    expect(temaDoCelular({ cor: "neon", em: 101 }, PC, 300)).toMatchObject({ theme: "basico-neon", temaEm: 101 });
    // O relógio do celular adiantado não pode travar o PC no futuro.
    expect(temaDoCelular({ cor: "neon", em: 9e15 }, PC, 300).temaEm).toBe(300);
    // Nenhum dos dois mudou ainda: cada um fica como está.
    expect(temaDoCelular({ cor: "neon", em: 0 }, com({ temaEm: 0 }), 300)).toEqual({});
  });

  it("chave desligada não muda nada; ligar pelo celular vale", () => {
    expect(temaDoCelular({ cor: "neon", em: 200 }, com({ temaJunto: false }), 300)).toEqual({});
    expect(temaDoCelular({ junto: true, cor: "neon", em: 200 }, com({ temaJunto: false }), 300)).toMatchObject({ temaJunto: true, theme: "basico-neon" });
    expect(temaDoCelular({ junto: false, cor: "neon", em: 200 }, PC, 300)).toEqual({ temaJunto: false });
  });

  it("a Noite do PC não vira Básico só porque a cor mudou no celular, e lixo é ignorado", () => {
    expect(temaDoCelular({ familia: "dark", cor: "mare", em: 200 }, com({ theme: "dark-elisio" }), 300).theme).toBe("dark-mare");
    expect(temaDoCelular({ familia: "x", cor: 3, modo: "y", designs: { inicio: "z", lume: "basico" }, em: 200 }, PC, 300)).toEqual({ theme: "basico-elisio", lumeDesign: "basico", temaEm: 200 });
  });
});
