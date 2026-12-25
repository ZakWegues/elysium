import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { instaladorEhDaEtiqueta } from "../src/services/versaoDoInstalador";

describe("o instalador é mesmo o da versão anunciada (25/12)", () => {
  it("aceita a versão da etiqueta, como o Windows a escreve", () => {
    expect(instaladorEhDaEtiqueta("2.116.0", "2.116.0")).toBe(true);
    expect(instaladorEhDaEtiqueta("2.116.0.0", "v2.116.0")).toBe(true);
    expect(instaladorEhDaEtiqueta(" 2.120.0 ", "2.120")).toBe(true);
  });
  it("recusa instalador antigo com etiqueta nova, e o que não diz a versão", () => {
    expect(instaladorEhDaEtiqueta("2.100.0", "2.117.0")).toBe(false);
    expect(instaladorEhDaEtiqueta("2.11.0", "2.110.0")).toBe(false);
    expect(instaladorEhDaEtiqueta("", "2.117.0")).toBe(false);
    expect(instaladorEhDaEtiqueta("", "")).toBe(false);
  });
  it("o atualizador confere antes de instalar", () => {
    const fonte = fs.readFileSync(path.join(__dirname, "../src/services/atualizacao.ts"), "utf8");
    expect(fonte).toMatch(/VersionInfo\.ProductVersion/);
    expect(fonte).toMatch(/instaladorEhDaEtiqueta\(a\.versao, d\.versao\)/);
  });
});
