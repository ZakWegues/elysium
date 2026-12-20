import { describe, expect, it, vi } from "vitest";

vi.mock("../src/main/config", () => ({ getConfig: () => ({ brainModel: "x" }), getGeminiKey: () => "" }));
const P = await import("../src/services/planos");
const { lerJsonDoPlano } = await import("../src/services/enriquecerPlano");

describe("planos (01/12)", () => {
  it("hora falada vira HH:MM", () => {
    expect(P.horaValida("19:00")).toBe("19:00");
    expect(P.horaValida("19h")).toBe("19:00");
    expect(P.horaValida("7 da noite")).toBe("19:00");
    expect(P.horaValida("9")).toBe("09:00");
    expect(P.horaValida("25:00")).toBeNull();
    expect(P.horaValida("")).toBeNull();
  });

  it("fichas do modelo: lê o JSON mesmo com texto em volta e limpa os campos", () => {
    const texto = 'Aqui:\n```json\n{"titulo":"Filmes do Tim Burton","descricao":"Na ordem de lançamento","itens":[' +
      '{"titulo":"Os Fantasmas se Divertem","resumo":"Um casal fantasma…","campos":{"Ano":"1988","Nota":"7,5","Onde assistir":"Max","Vazio":""},"feito":false},' +
      '{"titulo":"Edward Mãos de Tesoura","campos":{"Ano":1990},"feito":true},' +
      '{"titulo":"Os Fantasmas se Divertem"},{"titulo":""}]}\n```';
    const r = lerJsonDoPlano(texto)!;
    expect(r.titulo).toBe("Filmes do Tim Burton");
    expect(r.itens.map((i) => i.titulo)).toEqual(["Os Fantasmas se Divertem", "Edward Mãos de Tesoura"]);
    expect(r.itens[0].campos).toEqual({ Ano: "1988", Nota: "7,5", "Onde assistir": "Max" });
    expect(r.itens[1].feito).toBe(true);
    expect(lerJsonDoPlano("sem json")).toBeNull();
  });

  it("sincronizar pelo link (Classroom, 20/12): atualiza, entra o novo e não desmarca o que ele marcou", () => {
    const p = P.criarPlano({ titulo: "ETEC", tipo: "estudo", modelo: "secoes" });
    const base = { secao: "Química", feito: false };
    expect(P.sincronizarItens(p.id, [{ ...base, titulo: "Lista 1", link: "https://c/1" }]).novos).toBe(1);
    const um = P.obterPlano(p.id)!.itens[0];
    P.marcarItem(p.id, um.id, true);
    const r = P.sincronizarItens(p.id, [{ ...base, titulo: "Lista 1 (corrigida)", link: "https://c/1", prazo: 5 }, { ...base, titulo: "Lista 2", link: "https://c/2", feito: true }]);
    expect(r.novos).toBe(1);
    expect(r.plano!.itens.map((i) => [i.titulo, i.feito, i.prazo])).toEqual([["Lista 1 (corrigida)", true, 5], ["Lista 2", true, undefined]]);
  });

  it("criar, marcar e o lembrete com o próximo item, uma vez por dia", () => {
    const p = P.criarPlano({ titulo: "Filmes do Tim Burton", tipo: "filmes", itens: [
      { titulo: "Os Fantasmas se Divertem", campos: { Ano: "1988", "Onde assistir": "Max" } },
      { titulo: "Edward Mãos de Tesoura", campos: { Ano: "1990" } },
    ], lembrete: { hora: "19:00" } });
    expect(p.emoji).toBe("🎬");
    const marcado = P.marcarItem(p.id, p.itens[0].id, true)!;
    expect(P.proximoItem(marcado)?.titulo).toBe("Edward Mãos de Tesoura");
    expect(P.fraseDoLembrete(marcado)).toEqual({ titulo: "🎬 Filmes do Tim Burton (1/2)", corpo: "Filme de hoje: Edward Mãos de Tesoura — 1990" });
    const as19e05 = new Date(); as19e05.setHours(19, 5, 0, 0);
    const as18 = new Date(); as18.setHours(18, 0, 0, 0);
    expect(P.planosParaLembrar([marcado], as18.getTime())).toEqual([]);
    expect(P.lembrarPlanosAgora(as19e05.getTime()).map((l) => l.corpo)).toEqual(["Filme de hoje: Edward Mãos de Tesoura — 1990"]);
    // Já lembrou hoje: não repete.
    expect(P.lembrarPlanosAgora(as19e05.getTime() + 60_000)).toEqual([]);
    expect(P.acharPlano(P.listarPlanos(), "tim burton")?.id).toBe(p.id);
    expect(P.acharItens(marcado, ["edward"]).map((i) => i.titulo)).toEqual(["Edward Mãos de Tesoura"]);
    expect(P.apagarPlano(p.id)).toBe(true);
  });

  it("sem cota na hora: o plano nasce pendente e as fichas chegam depois, mantendo o que ele marcou", async () => {
    const p = P.criarPlano({ titulo: "Filmes", tipo: "filmes", itens: [{ titulo: "Edward Mãos de Tesoura" }], pendente: { pedido: "filmes do Tim Burton", jaFez: [], tentativas: 0 } });
    P.marcarItem(p.id, p.itens[0].id, true);
    // 1ª tentativa sem cota: continua pendente, conta a tentativa.
    expect(await P.completarFichasPendentes(async () => null)).toEqual([]);
    expect(P.obterPlano(p.id)?.pendente?.tentativas).toBe(1);
    const prontos = await P.completarFichasPendentes(async () => ({ itens: [{ titulo: "Os Fantasmas se Divertem", campos: { Ano: "1988" } }, { titulo: "Edward Mãos de Tesoura", campos: { Ano: "1990" } }] }));
    expect(prontos.map((x) => x.id)).toEqual([p.id]);
    const final = P.obterPlano(p.id)!;
    expect(final.pendente).toBeUndefined();
    expect(final.itens.map((i) => [i.titulo, i.feito])).toEqual([["Os Fantasmas se Divertem", false], ["Edward Mãos de Tesoura", true]]);
    P.apagarPlano(p.id);
  });

  it("título curto a partir do pedido", () => {
    expect(P.tituloDoPedido("ver os filmes do Tim Burton na ordem de lançamento; já vi Edward")).toBe("Filmes do Tim Burton");
    expect(P.tituloDoPedido("comprar os materiais de matemática para a aula de quinta")).toBe("Materiais de matemática");
    expect(P.tituloDoPedido("quero ler os livros do Tolkien, já li o Hobbit")).toBe("Livros do Tolkien");
    expect(P.tituloDoPedido("")).toBe("Plano");
  });
});
