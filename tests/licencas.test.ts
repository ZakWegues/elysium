import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
// @ts-expect-error script sem tipos
import { comLista } from "../scripts/gerar-licencas.mjs";

it("a lista de licenças acompanha as dependências travadas", () => {
  const texto = readFileSync("LICENCAS-DE-TERCEIROS.md", "utf8").replace(/\r\n/g, "\n");
  expect(texto === comLista(texto), "rode node scripts/gerar-licencas.mjs").toBe(true);
});
