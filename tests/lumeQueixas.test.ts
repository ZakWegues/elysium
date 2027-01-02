import { describe, expect, it } from "vitest";
import { dicaDaQueixa, telaDoAjuste } from "../src/services/lume/janelas";
import { telaDaChave } from "../src/services/lume/maosDoCelular";
import { ehTarefaDoLume } from "../src/services/lume/ponte";
import { atalho } from "../src/services/lume/rapido";
import type { Elemento } from "../src/services/lume/tipos";

describe("Lume: reclamou, ele acha o ajuste", () => {
  const casos: [string, string][] = [["o mouse tá muito rápido", "mousetouchpad"], ["a letra tá muito pequena", "easeofaccess-display"], ["a tela tá meio amarelada", "nightlight"], ["muita coisa abre sozinha com o pc", "startupapps"], ["meu pc dorme toda hora", "powersleep"], ["meu disco tá quase cheio", "storagesense"], ["meu microfone tá baixo", "sound"]];
  it.each(casos)("%s", (q, pagina) => { expect(telaDoAjuste(q)).toBe(`ms-settings:${pagina}`); expect(dicaDaQueixa(q)).toContain("reclamando"); expect(ehTarefaDoLume(q)).toBe(true); });
  it("no celular abre a tela do Android", () => { expect(telaDaChave("a letra tá muito pequena")).toBe("ajustes_DISPLAY"); expect(telaDaChave("a letra do celular tá muito pequena")).toBe("ajustes_DISPLAY"); });
  it("pedido e conversa não viram queixa", () => { expect(dicaDaQueixa("liga o bluetooth")).toBe(""); for (const t of ["a tela tá linda", "meu pc é bom", "o mouse quebrou"]) expect(telaDoAjuste(t), t).toBeNull(); });
});
describe("Lume: clica pelo nome incompleto", () => {
  const e = (nome: string, zona?: Elemento["zona"], tipo = "Button"): Elemento => ({ id: 1, tipo, nome, valor: "", estado: "", foco: false, x: nome.length, y: 5, l: 0, t: 0, w: 9, h: 9, ...(zona ? { zona } : {}) }) as Elemento;
  const faz = (pedido: string, ...els: Elemento[]) => atalho(pedido, { titulo: "", processo: "chrome", elementos: els }, async () => ({ elementos: [], coberto: false }), []).then((r) => r?.passos[0].alvo ?? null);
  it("só quando um botão só tem todas as palavras", async () => {
    expect(await faz("clica em exportar", e("Exportar relatório"), e("Imprimir"))).toBe("Exportar relatório");
    expect(await faz("clica em exportar", e("Exportar relatório"), e("Exportar planilha"))).toBeNull();
    expect(await faz("clica em porta", e("Exportar relatório"))).toBeNull();
  });
  it("dois iguais no navegador: vale o da página, a não ser que ele diga", async () => {
    const dele = { ...e("Menu", "navegador"), x: 77 }, seu = { ...e("Menu", "pagina"), x: 11 };
    const x = (p: string) => atalho(p, { titulo: "", processo: "chrome", elementos: [dele, seu] }, async () => ({ elementos: [], coberto: false }), []).then((r) => r?.passos[0].x);
    expect(await x("clica em menu")).toBe(11);
  });
});
