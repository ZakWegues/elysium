import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ shell: { openPath: vi.fn() } }));
import { enderecoDoMare, portaDoMare } from "../src/services/mare";
import { paginaPedida } from "../src/services/manualDoApp";

describe("30/12: Maré pelo celular", () => {
  it("só entrega endereço https e limpo", () => {
    expect(enderecoDoMare('{"url":"https://mare.exemplo.dev"}')).toBe("https://mare.exemplo.dev/");
    for (const ruim of ["", "{", "null", "{}", '{"url":5}', '{"url":"http://mare.exemplo.dev"}', '{"url":"intent://x"}', '{"url":"https://a:b@mare.exemplo.dev"}']) {
      expect(enderecoDoMare(ruim), ruim).toBeNull();
    }
  });
  it("só aceita porta de verdade", () => {
    expect(portaDoMare('{"port":3773,"pid":1}')).toBe(3773);
    for (const ruim of ["", "null", "{}", '{"port":"3773"}', '{"port":0}', '{"port":70000}']) expect(portaDoMare(ruim), ruim).toBeNull();
  });
  it("\"abre o Maré\" dito no celular leva ao botão dele; no PC e o mar, não", () => {
    for (const t of ["abre o Maré", "Ely, liga o Maré", "abre o Maré no celular", "inicia o mare aqui"]) expect(paginaPedida(t), t).toEqual({ tela: "pc/mare", rotulo: "Maré" });
    for (const t of ["abre o Maré no PC", "fecha o Maré", "como está a maré hoje", "abre a maré de Santos"]) expect(paginaPedida(t), t).toBeNull();
  });
});
