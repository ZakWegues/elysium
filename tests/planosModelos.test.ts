import { describe, expect, it, vi } from "vitest";

vi.mock("../src/main/config", () => ({ getConfig: () => ({ brainModel: "x" }), getGeminiKey: () => "", getApiKey: () => "" }));
const P = await import("../src/services/planos");
const M = await import("../src/services/montarPlano");
const { nomesDoPedido } = await import("../src/services/ferramentasDoPedido");

// O pedido que o dono mandou de voz em 14/12 (sem dado pessoal).
const XBOX = "tem algumas coisas que eu preciso fazer e comprar. Primeiro baixar o God's Tricks pro meu Xbox 360, que é a lojinha. Aí tem o tema Series 360. Aí tem o Órbita, que é o xCloud do Xbox 360. Para baixar eu preciso de um pendrive de pelo menos 64GB, eu consigo achar por uns R$30. Preciso também de um cabo HDMI, pesquisa o preço. E fazer a limpeza do meu Xbox, é R$100. Bota isso tudo na minha aba hoje como lista de tarefas: Xbox, e ao clicar aparecem as outras.";

describe("modelos de plano (14/12)", () => {
  it("o modelo sai do pedido: Xbox → seções; Tim Burton → fichas; viagem com datas → etapas; quarto → checklist", () => {
    expect(P.modeloDoPedido(XBOX, "geral")).toBe("secoes");
    expect(P.modeloDoPedido("quero ver os filmes do Tim Burton", "filmes")).toBe("fichas");
    expect(P.modeloDoPedido("planejar a viagem até o dia 20, passo a passo", "evento")).toBe("etapas");
    expect(P.modeloDoPedido("arrumar o quarto: cama, roupa, mesa", "geral")).toBe("checklist");
    expect(P.modeloDoPedido("qualquer coisa", "geral", 3)).toBe("secoes");
  });

  it("modelo falado ou escrito errado vira um dos 4", () => {
    expect(P.modeloValido("sessões")).toBe("secoes");
    expect(P.modeloValido("Etapa")).toBe("etapas");
    expect(P.modeloValido("lista")).toBeUndefined();
    expect(P.modeloDe({})).toBe("fichas");
  });

  it("preço: o número do R$ ganha do 64 GB", () => {
    expect(P.precoDe("pendrive de 64GB por uns R$30")).toBe(30);
    expect(P.precoDe("R$ 1.250,50")).toBe(1250.5);
    expect(P.precoDe("100 reais")).toBe(100);
    expect(P.precoDe("uns 150")).toBe(150);
    expect(P.precoDe("cabo HDMI")).toBeNull();
    expect(P.precoDe("pendrive 64GB")).toBeNull();
  });

  it("seções → itens com seção e preço; total e o que falta", () => {
    const itens = M.itensDasSecoes([
      { nome: "Baixar", itens: ["God's Tricks", "Tema Series 360", "Órbita"] },
      { nome: "Comprar", itens: [{ titulo: "Pendrive 64 GB", preco: 30 }, "Cabo HDMI"] },
      { nome: "Fazer", itens: ["Limpeza do Xbox (R$ 100)"] },
    ]);
    expect(itens.map((i) => i.secao)).toEqual(["Baixar", "Baixar", "Baixar", "Comprar", "Comprar", "Fazer"]);
    expect(itens.find((i) => i.titulo === "Limpeza do Xbox")?.preco).toBe(100);
    const plano = { tipo: "geral" as const, itens: itens.map((i, n) => ({ ...i, id: String(n), feito: i.titulo === "Pendrive 64 GB" })) };
    expect(P.totalDoPlano(plano)).toEqual({ total: 130, falta: 100, semPreco: 1, comPreco: 2 });
    expect(P.secoesDoPlano(plano).map((s) => s.nome)).toEqual(["Baixar", "Comprar", "Fazer"]);
    expect(P.reais(1250.5)).toBe("R$ 1.250,50");
  });

  it("a frase conta as seções, o total e o que vai pesquisar", () => {
    const itens = M.itensDasSecoes([{ nome: "Comprar", itens: [{ titulo: "Pendrive", preco: 30 }, "Cabo HDMI"] }, { nome: "Fazer", itens: [{ titulo: "Limpeza", preco: 100 }] }]);
    const p = { id: "x", titulo: "Xbox 360", tipo: "geral" as const, modelo: "secoes" as const, emoji: "✨", itens: itens.map((i, n) => ({ ...i, id: String(n), feito: false })), criadoEm: 0, atualizadoEm: 0 };
    expect(M.fraseDoPlanoCriado(p, ["Cabo HDMI"])).toBe('Plano "Xbox 360" criado no Hoje com 2 seções: Comprar (2), Fazer (1). Total até agora: R$ 130 + 1 item sem preço. Vou pesquisar o preço de Cabo HDMI e ponho lá.');
    expect(M.semPrecoParaPesquisar(p).map((i) => i.titulo)).toEqual(["Cabo HDMI"]);
  });

  it("preços pesquisados: lê faixa, valor e só link https", () => {
    expect(M.lerPrecos('ok {"itens":[{"titulo":"Cabo HDMI","faixa":"R$ 25–40","preco":32,"link":"https://exemplo.com/cabo"},{"titulo":"x","link":"http://a"}]}'))
      .toEqual([{ titulo: "Cabo HDMI", preco: 32, faixa: "R$ 25–40", link: "https://exemplo.com/cabo" }]);
  });
});

describe("a Ely acha o criar_plano (14/12)", () => {
  it("o pedido do Xbox e as duas correções levam as ferramentas de plano", () => {
    expect(nomesDoPedido(XBOX).has("criar_plano")).toBe(true);
    // "como meta, na aba hoje" não tinha nenhuma palavra do grupo.
    expect(nomesDoPedido("Não, não é isso que eu quero não. Eu quero que você coloque isso como meta na aba hoje.").has("criar_plano")).toBe(true);
    expect(nomesDoPedido("Adiciona os meus planos isso.", XBOX).has("criar_plano")).toBe(true);
    expect(nomesDoPedido("comprei o pendrive").has("marcar_no_plano")).toBe(true);
    expect(nomesDoPedido("deixa o xbox como checklist").has("mudar_modelo_do_plano")).toBe(true);
  });
});

describe("seções tortas do modelo local (15/12)", async () => {
  const { repararSecao, itensDasSecoes } = await import("../src/services/montarPlano");
  it("frase no nome e itens vazios viram verbo + itens", () => {
    expect(repararSecao({ nome: "Baixar God's Tricks e o tema Series 360", itens: [] })).toEqual({ nome: "Baixar", itens: ["God's Tricks", "tema Series 360"] });
  });
  it("frase no nome com itens: só o nome encurta", () => {
    const r = repararSecao({ nome: "Comprar pendrive de 64GB por 30 reais e cabo HDMI", itens: [{ titulo: "Pendrive de 64GB", preco: 30 }] });
    expect(r.nome).toBe("Comprar");
    expect(r.itens).toHaveLength(1);
  });
  it("nome curto fica", () => {
    expect(repararSecao({ nome: "Comprar", itens: ["cabo"] })).toEqual({ nome: "Comprar", itens: ["cabo"] });
  });
  it("o que o 9B mandou no teste vira 3 seções, preço 0 = sem preço", () => {
    const itens = itensDasSecoes([
      { itens: [], nome: "Baixar God's Tricks e o tema Series 360" },
      { itens: [{ preco: 30, titulo: "Pendrive de 64GB" }, { preco: 0, titulo: "Cabo HDMI" }], nome: "Comprar pendrive de 64GB por 30 reais e cabo HDMI" },
      { itens: [{ preco: 100, titulo: "Limpeza" }], nome: "Fazer a limpeza" },
    ]);
    expect(itens.map((i) => `${i.secao}:${i.titulo}:${i.preco ?? "-"}`)).toEqual([
      "Baixar:God's Tricks:-", "Baixar:tema Series 360:-", "Comprar:Pendrive de 64GB:30", "Comprar:Cabo HDMI:-", "Fazer:Limpeza:100",
    ]);
  });
});
