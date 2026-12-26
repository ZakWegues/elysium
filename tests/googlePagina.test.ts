import { expect, it, vi } from "vitest";

vi.mock("electron", () => ({ shell: {}, app: { getPath: () => "." }, safeStorage: {} }));
vi.mock("electron-store", () => ({ default: class { get(): undefined { return undefined; } set(): void { /* de mentira */ } } }));
vi.mock("../src/main/config", () => ({ getGoogleCliente: () => ({ id: "", segredo: "" }), cifrarTexto: (t: string) => t, decifrarTexto: (t: string) => t }));
import { paginaDoFim } from "../src/services/googleOAuth";

it("a página do fim do login não deixa texto de fora virar HTML", () => {
  const p = paginaDoFim(false, `O Google recusou: <img src=x onerror="alert('1')">&.`);
  expect(p).not.toContain("<img");
  expect(p).toContain("&#60;img src=x onerror=&#34;alert(&#39;1&#39;)&#34;&#62;&#38;.");
  expect(p).toContain("Não deu certo");
  expect(paginaDoFim(true, "Agenda ligada.")).toContain("<h2>Pronto</h2><p>Agenda ligada.</p>");
});
