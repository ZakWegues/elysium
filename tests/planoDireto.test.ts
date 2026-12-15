import { describe, expect, it } from "vitest";
import { itemDoPlano, lerPedidoDireto, planoCitado, resolverDireto, resumoDoPlano } from "../src/services/planoDireto";
import type { Plano } from "../src/services/planos";

// 15/12: frases reais do dono (prints do teste do Xbox) resolvidas sem modelo.

const item = (id: string, titulo: string, extra: Record<string, unknown> = {}) => ({ id, titulo, feito: false, ...extra });
const xbox: Plano = {
  id: "x", titulo: "Xbox e Compras", tipo: "compras", emoji: "🛒", criadoEm: 1, atualizadoEm: 3,
  itens: [item("1", "God's Tricks"), item("2", "Series 360"), item("3", "Orbita (xCloud)"), item("4", "Pendrive 64GB", { preco: 30 }), item("5", "Cabo HDMI"), item("6", "Limpeza do Xbox", { preco: 100 })],
} as Plano;
const filmes: Plano = { id: "f", titulo: "Filmes do Tim Burton", tipo: "filmes", emoji: "🎬", criadoEm: 1, atualizadoEm: 2, itens: [item("a", "Pee-wee's Big Adventure"), item("b", "Edward Mãos de Tesoura")] } as Plano;
const ps = [xbox, filmes];

describe("frases diretas", () => {
  it("trocar o desenho (as falas dos prints)", () => {
    expect(lerPedidoDireto("Troque o designzinho disso para sessões, para ter uma parte de comprar, outra de fazer, outra de baixar, entende?")).toMatchObject({ tipo: "modelo", modelo: "secoes" });
    expect(lerPedidoDireto("Ajusta a lista de afazeres do Xbox e compras que você fez para que ela seja baseada em sessões.")).toMatchObject({ tipo: "modelo", modelo: "secoes" });
    expect(lerPedidoDireto("deixa o Xbox como checklist")).toEqual({ tipo: "modelo", modelo: "checklist", plano: "xbox" });
    expect(lerPedidoDireto("muda o plano do tim burton para fichas")).toMatchObject({ tipo: "modelo", modelo: "fichas", plano: "tim burton" });
  });
  it("criar plano novo não é troca de modelo", () => {
    expect(lerPedidoDireto("cria um plano com seções de baixar e comprar")).toBeNull();
  });
  it("marcar, tirar, preço, pôr em seção", () => {
    expect(lerPedidoDireto("comprei o pendrive")).toEqual({ tipo: "marcar", item: "pendrive" });
    expect(lerPedidoDireto("já baixei o tema")).toEqual({ tipo: "marcar", item: "tema" });
    expect(lerPedidoDireto("tira o tema")).toEqual({ tipo: "remover", item: "tema" });
    expect(lerPedidoDireto("tira o cabo do plano do xbox")).toEqual({ tipo: "remover", item: "cabo", plano: "xbox" });
    expect(lerPedidoDireto("o cabo foi 35")).toEqual({ tipo: "preco", item: "cabo", preco: 35 });
    expect(lerPedidoDireto("o pendrive custou 29,90 reais")).toEqual({ tipo: "preco", item: "pendrive", preco: 29.9 });
    expect(lerPedidoDireto("põe um controle em Comprar")).toEqual({ tipo: "adicionar", itens: ["controle"], secao: "comprar" });
  });
  it("conversa e outros pedidos passam", () => {
    for (const t of ["põe o volume em 40", "bota no hoje uma lista do xbox", "quanto custa um cabo hdmi?", "tira um print", "o que você acha do filme?", "coloca música"]) {
      const pd = lerPedidoDireto(t);
      // "tira um print" é lido como remover, mas não acha item: o resolver devolve null.
      if (pd) expect(resolverDireto(pd, ps, t)).toBeNull();
    }
  });
});

describe("achar sem dúvida", () => {
  it("item nos dois sentidos", () => {
    expect(itemDoPlano(xbox, "pendrive")?.id).toBe("4");
    expect(itemDoPlano(xbox, "o pendrive de 64gb")?.id).toBe("4");
    expect(itemDoPlano(xbox, "cabo")?.id).toBe("5");
    expect(itemDoPlano(xbox, "orbita")?.id).toBe("3");
    expect(itemDoPlano(xbox, "controle")).toBeUndefined();
  });
  it("plano citado", () => {
    expect(planoCitado(ps, "xbox")?.id).toBe("x");
    expect(planoCitado(ps, "tim burton")?.id).toBe("f");
  });
  it("modelo sem nome vai para o plano citado na frase ou o mais recente", () => {
    const t = "Ajusta a lista de afazeres do Xbox e compras que você fez para que ela seja baseada em sessões.";
    expect(resolverDireto(lerPedidoDireto(t)!, ps, t)?.plano.id).toBe("x");
    const t2 = "troque o designzinho disso para seções";
    expect(resolverDireto(lerPedidoDireto(t2)!, [filmes, xbox], t2)?.plano.id).toBe("f");
  });
  it("marcar acha o item no único plano que tem", () => {
    const r = resolverDireto({ tipo: "marcar", item: "pendrive" }, ps, "comprei o pendrive");
    expect(r?.plano.id).toBe("x");
    expect(r?.item?.id).toBe("4");
  });
  it("pôr em seção só se o plano tem a seção", () => {
    expect(resolverDireto({ tipo: "adicionar", itens: ["controle"], secao: "comprar" }, ps, "")).toBeNull();
    const comSecoes = { ...xbox, modelo: "secoes", itens: xbox.itens.map((i) => ({ ...i, secao: "Comprar" })) } as Plano;
    expect(resolverDireto({ tipo: "adicionar", itens: ["controle"], secao: "comprar" }, [comSecoes], "")?.plano.id).toBe("x");
  });
});

describe("cartão do chat", () => {
  it("total, falta e seções", () => {
    const p = { ...xbox, modelo: "secoes", itens: xbox.itens.map((i, k) => ({ ...i, secao: k < 3 ? "Baixar" : k < 5 ? "Comprar" : "Fazer", feito: k === 3 })) } as Plano;
    const r = resumoDoPlano(p);
    expect(r).toMatchObject({ id: "x", feitos: 1, total: 6, modelo: "secoes" });
    expect(r.secoes).toEqual([{ nome: "Baixar", n: 3 }, { nome: "Comprar", n: 2 }, { nome: "Fazer", n: 1 }]);
    expect(r.linhaDoTotal).toContain("R$");
  });
});

describe("seção pelo nome e a frase do próximo (15/12)", async () => {
  const { secaoDoItem, secoesSugeridas, fraseDoLembrete } = await import("../src/services/planos");
  it("os 6 do Xbox", () => {
    expect(secoesSugeridas(xbox.itens, "compras")).toEqual(["Baixar", "Baixar", "Baixar", "Comprar", "Comprar", "Fazer"]);
    expect(secaoDoItem({ titulo: "Limpeza do Xbox" }, "geral")).toBe("Fazer");
    expect(secaoDoItem({ titulo: "Tema Series 360" })).toBe("Baixar");
  });
  it("\"Falta comprar\" só para coisa de comprar", () => {
    expect(fraseDoLembrete(xbox).corpo).toBe("Próximo: God's Tricks");
    expect(fraseDoLembrete({ ...xbox, itens: xbox.itens.slice(3) } as Plano).corpo).toBe("Falta comprar: Pendrive 64GB");
  });
});
