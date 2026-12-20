import { describe, expect, it, vi } from "vitest";

vi.mock("electron-store", () => ({ default: class { private d: Record<string, unknown>; constructor(o: { defaults?: Record<string, unknown> }) { this.d = JSON.parse(JSON.stringify(o?.defaults ?? {})); } get(k: string) { return this.d[k]; } set(k: string, v: unknown) { this.d[k] = v; } set store(v: Record<string, unknown>) { this.d = v; } } }));
vi.mock("../src/main/config", () => ({ getApiKey: () => "", getConfig: () => ({}) }));
vi.mock("../src/services/llm", () => ({ callChat: vi.fn() }));
const criarCartao = vi.fn();
vi.mock("../src/services/cartoes", () => ({ criarCartao }));

const E = await import("../src/services/estudo");
const { TEMAS, MATERIAS, temaPorId } = await import("../src/services/edital");

const DIA = 86_400_000;
const hoje = new Date(2027, 2, 10, 9, 0);
const base = { temas: {}, erros: 0, historico: [], redacoes: [], feitos: { dia: "", blocos: [] }, cartoesVencidos: 0 };
const tema = (materia: string) => TEMAS.find((t) => t.materia === materia)!.id;

describe("edital (20/12)", () => {
  it("ids de tema únicos e toda matéria com temas", () => {
    expect(new Set(TEMAS.map((t) => t.id)).size).toBe(TEMAS.length);
    for (const m of MATERIAS) expect(TEMAS.some((t) => t.materia === m.id)).toBe(true);
  });
});

describe("plano do dia", () => {
  it("sem histórico: dois temas novos de matérias diferentes, que pesam mais, mais extras", () => {
    const p = E.planoDoDia(base, hoje);
    const essenciais = p.filter((b) => b.essencial);
    expect(essenciais.map((b) => b.tipo)).toEqual(["novo", "novo"]);
    const mats = essenciais.map((b) => temaPorId(b.tema!)!.materia);
    expect(mats[0]).not.toBe(mats[1]);
    for (const m of mats) expect(MATERIAS.find((x) => x.id === m)!.peso).toBe(3);
    expect(p.some((b) => b.tipo === "simulado" && !b.essencial)).toBe(true);
    expect(p.some((b) => b.tipo === "redacao")).toBe(true);
  });

  it("cartões vencidos e tema fraco vêm primeiro; feito do dia marca", () => {
    const fraco = tema("qui");
    const e = { ...base, cartoesVencidos: 3, temas: { [fraco]: { ok: 1, n: 5, em: 0 } }, feitos: { dia: "2027-03-10", blocos: ["revisao"] } };
    const p = E.planoDoDia(e, hoje);
    expect(p[0]).toMatchObject({ tipo: "revisao", feito: true, titulo: "Revisar 3 cartões" });
    expect(p[1]).toMatchObject({ tipo: "fraco", tema: fraco, feito: false });
    expect(p[1].detalhe).toContain("20%");
  });

  it("feito de ontem não vale hoje", () => {
    const p = E.planoDoDia({ ...base, cartoesVencidos: 1, feitos: { dia: "2027-03-09", blocos: ["revisao"] } }, hoje);
    expect(p[0].feito).toBe(false);
  });

  it("a menos de 30 dias da prova, o mini-simulado vira essencial", () => {
    const p = E.planoDoDia({ ...base, diasParaProva: 12 }, hoje);
    expect(p.find((b) => b.tipo === "simulado")).toMatchObject({ essencial: true });
    expect(p.filter((b) => b.essencial && b.tipo === "novo")).toHaveLength(1);
  });

  it("simulado recente, redação recente e poucos erros: sem esses extras", () => {
    const p = E.planoDoDia({ ...base, erros: 2, historico: [{ tipo: "mini", prova: "fuvest", ok: 10, n: 15, em: hoje.getTime() - DIA }], redacoes: [{ em: hoje.getTime() - 2 * DIA, prova: "enem", nota: 800, max: 1000, resumo: "" }] }, hoje);
    expect(p.map((b) => b.tipo)).not.toContain("simulado");
    expect(p.map((b) => b.tipo)).not.toContain("redacao");
    expect(p.map((b) => b.tipo)).not.toContain("erros");
  });

  it("leitura pendente da Fuvest entra como extra", () => {
    const p = E.planoDoDia({ ...base, leituraPendente: "Uma obra" }, hoje);
    expect(p.find((b) => b.tipo === "leitura")).toMatchObject({ titulo: "Ler: Uma obra", essencial: false });
  });
});

describe("desempenho", () => {
  it("temas fracos: 3+ respostas e abaixo de 70%, piores primeiro", () => {
    const [a, b, c] = [tema("hist"), tema("geo"), tema("mat")];
    const f = E.temasFracos({ [a]: { ok: 2, n: 4, em: 0 }, [b]: { ok: 0, n: 3, em: 0 }, [c]: { ok: 1, n: 2, em: 0 }, x: { ok: 0, n: 9, em: 0 } });
    expect(f.map((x) => x.tema)).toEqual([b, a]);
  });

  it("soma respostas por tema e por matéria", () => {
    const t = tema("bio");
    const s = E.somarRespostas({}, [{ tema: t, acertou: true }, { tema: t, acertou: false }], 5);
    expect(s[t]).toEqual({ ok: 1, n: 2, em: 5 });
    expect(E.porMateria(s).find((m) => m.id === "bio")).toMatchObject({ ok: 1, n: 2 });
  });

  it("distribuição do simulado soma o total e dá mais às matérias de peso", () => {
    for (const n of [15, 45]) {
      const d = E.distribuicao(n);
      expect(d.reduce((s, x) => s + x.n, 0)).toBe(n);
      expect(d.find((x) => x.materia === "hist")!.n).toBeGreaterThanOrEqual(d.find((x) => x.materia === "fis")!.n);
    }
  });

  it("dias até a próxima prova guardada", () => {
    const datas = { lista: [{ prova: "Fuvest", fase: "1ª fase", data: "2027-03-01" }, { prova: "Enem", fase: "1º dia", data: "2027-03-20" }], fontes: [], em: 0 };
    expect(E.diasAte(datas, hoje)).toEqual({ dias: 10, prova: "Enem", fase: "1º dia" });
    expect(E.diasAte(null, hoje)).toBeNull();
  });
});

describe("questões do modelo", () => {
  const ok = { tema: tema("port"), enunciado: "Leia o trecho e responda à pergunta.", alternativas: ["A) certa", "b", "c", "d", "e"], certa: 0, explicacao: "porque sim" };

  it("valida, tira a letra da frente e embaralha mantendo a certa", () => {
    const qs = E.questoesValidas({ questoes: [ok, { ...ok, alternativas: ["a", "b"] }, { ...ok, certa: 7 }, { ...ok, tema: "inexistente" }] }, "fuvest", tema("geo"), () => 0);
    expect(qs).toHaveLength(2);
    expect(qs[0].alternativas[qs[0].certa]).toBe("certa");
    expect(qs[0].certa).not.toBe(0);
    expect(qs[1].tema).toBe(tema("geo"));
    expect(qs[0].materia).toBe("port");
  });

  it("acha o JSON com cerca e texto em volta", () => {
    expect(E.jsonDaResposta("Aqui:\n```json\n{\"a\":1}\n```")).toEqual({ a: 1 });
    expect(E.jsonDaResposta("blá {\"b\":2} fim")).toEqual({ b: 2 });
    expect(E.jsonDaResposta("nada")).toBeNull();
  });
});

describe("sessão", () => {
  it("corrige: soma por tema, erro fica no caderno e vira cartão, não vista não conta", async () => {
    const q = (id: string, materia: string, certa: number) => ({ id, tema: tema(materia), materia, prova: "fuvest" as const, enunciado: "Enunciado da questão de teste", alternativas: ["a", "b", "c", "d", "e"], certa, explicacao: "x" });
    E._zerarEstudo();
    await expect(E.montarSessao({ tipo: "erros" })).rejects.toThrow("vazio");
    E._zerarEstudo({ erros: [q("1", "hist", 0), q("2", "geo", 1), q("3", "mat", 2)] });
    const m = await E.montarSessao({ tipo: "erros" });
    expect(m.questoes).toHaveLength(3);
    const r = E.responderSessao(m.sessao, [{ id: "1", resposta: 0 }, { id: "2", resposta: 4 }]);
    expect(r).toMatchObject({ ok: 1, n: 2, errados: ["2"] });
    expect(criarCartao).toHaveBeenCalledTimes(1);
    const est = E.estadoDoEstudo(0, hoje);
    expect(est.erros).toBe(2); // acertou a 1 (sai), errou a 2 (fica), a 3 nem viu (fica)
    expect(est.materias.find((x) => x.id === "hist")).toMatchObject({ ok: 1, n: 1 });
    expect(est.historico).toHaveLength(1);
    expect(() => E.responderSessao(m.sessao, [])).toThrow();
  });
});

describe("redação", () => {
  it("prende as notas no máximo, arredonda o Enem de 40 em 40 e soma", () => {
    const c = E.correcaoValida({ criterios: [{ nota: 190 }, { nota: 999 }, { nota: 100 }, { nota: -5 }, { nota: 150 }], melhorar: ["a", "", "b"], resumo: "ok" }, "enem")!;
    expect(c.criterios.map((x) => x.nota)).toEqual([200, 200, 120, 0, 160]);
    expect(c).toMatchObject({ nota: 680, max: 1000, melhorar: ["a", "b"] });
    const f = E.correcaoValida({ criterios: [{ nota: 18 }, { nota: 20 }, { nota: 10 }] }, "fuvest")!;
    expect(f).toMatchObject({ nota: 43, max: 50 });
    expect(E.correcaoValida({}, "enem")).toBeNull();
  });
});

describe("vídeos", () => {
  it("só fica o vídeo que o oEmbed confirma", async () => {
    const busca = vi.fn(async (u: string) => (u.includes("AAAAAAAAAAA") ? new Response(JSON.stringify({ title: "Aula", author_name: "Canal" })) : new Response("", { status: 404 })));
    expect(await E.conferirVideo("https://youtu.be/AAAAAAAAAAA", busca as unknown as typeof fetch)).toEqual({ titulo: "Aula", canal: "Canal", url: "https://www.youtube.com/watch?v=AAAAAAAAAAA" });
    expect(await E.conferirVideo("https://www.youtube.com/watch?v=BBBBBBBBBBB", busca as unknown as typeof fetch)).toBeNull();
    expect(await E.conferirVideo("https://vimeo.com/1", busca as unknown as typeof fetch)).toBeNull();
  });
});
