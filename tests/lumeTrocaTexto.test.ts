import { describe, expect, it } from "vitest";
import { mesmoDado } from "../src/services/lume/insistir";
import { lerPassos } from "../src/services/lume/regras";
import type { Elemento } from "../src/services/lume/tipos";

const campo = (id: number, nome: string, valor: string, foco = false): Elemento => ({ id, tipo: "Edit", nome, valor, estado: "", foco, x: 50, y: id * 40, l: 0, t: id * 40, w: 100, h: 20 }) as Elemento;
const ordem = (els: Elemento[], ...passos: unknown[]) => lerPassos({ vejo: "", passos }, els).passos.map((p) => p.tecla ?? (p.acao === "clicar" ? `vai ${p.alvo}` : p.acao));
describe("Lume: trocar o texto de um campo", () => {
  const els = [campo(1, "Nome", "Beto", true), campo(2, "Data", "5/3/2027")];
  const tudo = { acao: "tecla", tecla: "ctrl+a", fala: "a" }, nova = { acao: "escrever", id: 2, texto: "05/03/2027", fala: "b" };
  it("seleciona tudo só depois de estar no campo", () => {
    expect(ordem(els, tudo, nova)).toEqual(["vai Data", "ctrl+a", "escrever"]);
    expect(ordem(els, { acao: "clicar", id: 2, fala: "x" }, tudo, nova)).toEqual(["vai Data", "ctrl+a", "escrever"]);
    // A data já está certa: reescrever é perder a vez do "Salvar".
    expect(ordem([els[0], campo(2, "Data", "05/03/2027"), { ...campo(3, "Salvar", ""), tipo: "Button" }], tudo, nova, { acao: "clicar", id: 3, fala: "c" })).toEqual(["vai Salvar"]);
    expect(ordem([{ ...els[0], foco: false }, { ...els[1], foco: true }], tudo, nova)).toEqual(["ctrl+a", "escrever"]);
  });
  it("o mesmo dado noutro formato entra no lugar; texto que continua, não", () => {
    expect(mesmoDado("5/3/2027", "05/03/2027", [])).toBe(true);
    expect(mesmoDado("5/3/202705/03/2027", "05/03/2027", ["5/3/2027", "05/03/2027"])).toBe(true);
    expect(mesmoDado("5/3/2027", "6/3/2027", ["5/3/2027"])).toBe(false);
    expect(mesmoDado("Lista: pão", "leite", ["pão"])).toBe(false);
    expect(mesmoDado("05/03/2027", "05/03/2027", [])).toBe(false); expect(mesmoDado("", "oi", [])).toBe(false);
  });
});

describe("Lume: foto leve", () => {
  it("só quando a lista da página já conta a tela", async () => {
    const { listaBasta } = await import("../src/services/lume/cerebroAoVivo");
    const l = (n: number) => Array.from({ length: n }, (_, i) => `${i}|Button|B${i}`).join("\n");
    expect(listaBasta(`Controles:\n${l(8)}`)).toBe(true); expect(listaBasta(`Controles:\n${l(3)}`)).toBe(false);
    expect(listaBasta(`Controles do PRÓPRIO NAVEGADOR:\n${l(9)}\n\nControles da PÁGINA aberta:\n${l(1)}`)).toBe(false);
    expect(listaBasta("Controles:\n(nenhum lido, use a foto)")).toBe(false);
  });
});
