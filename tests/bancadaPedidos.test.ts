import { describe, expect, it, vi } from "vitest";

vi.mock("../src/main/config", () => ({ getConfig: () => ({ brainModel: "x" }), getGeminiKey: () => "", getApiKey: () => "" }));
vi.mock("electron", () => ({ app: { getPath: () => ".", getVersion: () => "0" }, shell: {}, clipboard: {}, screen: {}, Notification: class {} }));
const { nomesDoPedido } = await import("../src/services/ferramentasDoPedido");
const { modeloDoPedido } = await import("../src/services/planos");
const { semEfeitoNaoPedido } = await import("../src/services/command");

/**
 * 14/12 — bancada de pedidos reais (o caminho sem modelo): a ferramenta certa é oferecida, o
 * modelo do plano sai certo e o roteador antigo não faz arquivo nem abre site sem pedido.
 * Frases no jeito que o dono fala (ditado, sem pontuação certa); nada pessoal.
 */
const PLANO: [string, string][] = [
  ["bota isso tudo na minha aba hoje como lista de tarefas", "criar_plano"],
  ["coloca isso como meta na aba hoje", "criar_plano"],
  ["adiciona nos meus planos isso", "criar_plano"],
  ["quero ver os filmes do tim burton coloca na minha lista", "criar_plano"],
  ["cria um checklist pra arrumar o quarto", "criar_plano"],
  ["faz um passo a passo pra eu estudar pra prova de sexta", "criar_plano"],
  ["planeja minha viagem pra praia", "criar_plano"],
  ["tenho que comprar um pendrive e um cabo hdmi", "criar_plano"],
  ["uma lista de compras pro mercado", "criar_plano"],
  ["meu objetivo é ler 10 livros esse ano", "criar_plano"],
  ["comprei o pendrive", "marcar_no_plano"],
  ["baixei o tema", "marcar_no_plano"],
  ["tira o tema do plano do xbox", "remover_do_plano"],
  ["o cabo custou 35 reais, ajusta no plano", "ajustar_item_do_plano"],
  ["deixa o xbox como checklist", "mudar_modelo_do_plano"],
  ["separa em seções", "mudar_modelo_do_plano"],
  ["quais são meus planos", "ver_planos"],
];

const MODELO: [string, Parameters<typeof modeloDoPedido>[1], string][] = [
  ["baixar o tema e o órbita, comprar um pendrive de uns R$30 e fazer a limpeza do xbox", "geral", "secoes"],
  ["os filmes do tim burton", "filmes", "fichas"],
  ["a série the office inteira", "series", "fichas"],
  ["livros do machado de assis", "livros", "fichas"],
  ["arrumar o quarto: cama, roupa, mesa", "geral", "checklist"],
  ["estudar pra prova de cálculo até dia 20", "estudo", "etapas"],
  ["passo a passo pra montar o pc", "geral", "etapas"],
  ["lista do mercado: arroz, feijão, café", "compras", "checklist"],
  ["comprar o material e marcar a consulta e baixar o app do banco", "geral", "secoes"],
  ["faz em seções: casa e trabalho", "geral", "secoes"],
];

describe("bancada de pedidos reais (14/12)", () => {
  it.each(PLANO)("%s → %s oferecida", (texto, ferramenta) => {
    expect(nomesDoPedido(texto).has(ferramenta)).toBe(true);
  });

  it.each(MODELO)("%s (%s) → %s", (texto, tipo, modelo) => {
    expect(modeloDoPedido(texto, tipo)).toBe(modelo);
  });

  it("o pedido longo do celular não vira .txt nem abre o Google no PC", () => {
    const acoes = [{ action: "create_file", filename: "xbox.txt", content: "" }, { action: "open_url", url_or_query: "preço cabo hdmi" }] as never;
    for (const t of ["bota no hoje e pesquisa o preço do cabo", "coloca como meta", "faz uma lista de tarefas pra mim"]) {
      expect(semEfeitoNaoPedido(acoes, t)).toEqual([{ action: "chat" }]);
    }
  });
});
