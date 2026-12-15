import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => ".", getVersion: () => "0" }, shell: {}, clipboard: {}, screen: {}, Notification: class {} }));
const { semEfeitoNaoPedido } = await import("../src/services/command");

describe("o roteador antigo não inventa efeito no PC (14/12)", () => {
  it("lista no Hoje não vira .txt nem abre o Google", () => {
    const acoes = [{ action: "create_file", filename: "xbox.txt", content: "x" }, { action: "open_url", url_or_query: "cabo hdmi preço" }] as never;
    expect(semEfeitoNaoPedido(acoes, "bota isso tudo na minha aba hoje, se puder pesquisar o preço")).toEqual([{ action: "chat" }]);
  });
  it("quando ele pede, deixa", () => {
    expect(semEfeitoNaoPedido([{ action: "create_file", filename: "a.txt", content: "" }] as never, "salva um arquivo txt com isso")).toHaveLength(1);
    expect(semEfeitoNaoPedido([{ action: "open_url", url_or_query: "x" }] as never, "abre o site da kabum")).toHaveLength(1);
  });
});

describe("site pedido do celular abre no celular (14/12)", async () => {
  const { urlDoPedido, pediuNoPc } = await import("../src/actions/openUrl");
  it("acha o endereço e só vai ao PC com 'no PC'", () => {
    expect(urlDoPedido("youtube")).toEqual({ url: "https://youtube.com", busca: false });
    expect(urlDoPedido("cabo hdmi preço").busca).toBe(true);
    expect(pediuNoPc("abre o youtube no pc")).toBe(true);
    expect(pediuNoPc("abre no meu computador")).toBe(true);
    expect(pediuNoPc("pesquisa o preço do cabo")).toBe(false);
  });
});
