import { describe, expect, it, vi } from "vitest";

vi.mock("electron-store", () => ({ default: class { private d: Record<string, unknown>; constructor(o: { defaults?: Record<string, unknown> }) { this.d = JSON.parse(JSON.stringify(o?.defaults ?? {})); } get(k: string) { return this.d[k]; } set(k: string, v: unknown) { this.d[k] = v; } set store(v: Record<string, unknown>) { this.d = v; } } }));
vi.mock("../src/main/config", () => ({ getApiKey: () => "", getConfig: () => ({}) }));
const callChat = vi.fn();
vi.mock("../src/services/llm", () => ({ callChat }));
const gerarGemini = vi.fn(async () => null);
vi.mock("../src/services/gemini", () => ({ gerarGemini }));
const criarCartao = vi.fn();
vi.mock("../src/services/cartoes", () => ({ criarCartao }));

const E = await import("../src/services/estudo");
const { TEMAS, MATERIAS, temaPorId } = await import("../src/services/edital");
const { PACOTE } = await import("../src/services/pacoteEstudo");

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
    const r = E.responderSessao(m.sessao, [{ id: "1", resposta: 0 }, { id: "2", resposta: 4 }], hoje.getTime());
    expect(r).toMatchObject({ ok: 1, n: 2, errados: ["2"] });
    expect(criarCartao).toHaveBeenCalledTimes(1);
    const est = E.estadoDoEstudo(0, hoje);
    expect(est.erros).toBe(3); // acertou a 1 (falta outro dia), errou a 2, a 3 nem viu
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

describe("conteúdo pronto (21/12)", () => {
  it("todo tema tem resumo e questões válidas (matemática conta com o gerador do celular)", () => {
    const ids = new Set<string>();
    const confere = (onde: string, q: { id: string; e: string; a: string[]; c: number; x: string }) => {
      expect(new Set(q.a).size, `${onde}: ${q.e}`).toBe(5);
      expect(q.c).toBeGreaterThanOrEqual(0);
      expect(q.c).toBeLessThan(5);
      expect(q.x.length, `${onde}: ${q.e}`).toBeGreaterThan(20);
      expect(ids.has(q.id), `${onde}: id repetido`).toBe(false);
      ids.add(q.id);
    };
    for (const t of TEMAS) {
      const p = PACOTE.temas[t.id];
      expect(p?.t.length, t.id).toBeGreaterThan(400);
      expect(p.q.length, t.id).toBeGreaterThanOrEqual(t.materia === "mat" ? 3 : 5);
      p.q.forEach((q) => confere(t.id, q));
      for (const v of p.v) expect(v.url, t.id).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
    }
    expect(PACOTE.obras).toHaveLength(9);
    for (const o of PACOTE.obras) { expect(o.q).toHaveLength(5); o.q.forEach((q) => confere(o.id, q)); }
  });

  it("banco de questões: sem repetição, sem pista pelo gabarito e cabendo na tela do celular", () => {
    const todas = [
      ...Object.entries(PACOTE.temas).flatMap(([onde, t]) => t.q.map((q) => ({ ...q, onde }))),
      ...PACOTE.obras.flatMap((o) => o.q.map((q) => ({ ...q, onde: o.id }))),
    ];
    expect(todas.length).toBeGreaterThanOrEqual(800);
    for (const id of Object.keys(PACOTE.temas)) expect(temaPorId(id), id).toBeTruthy();
    for (const t of TEMAS) expect(PACOTE.temas[t.id].q.length, t.id).toBeGreaterThanOrEqual(8);

    const limpo = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const enunciados = new Map<string, string>();
    // Altura aproximada no Quiz: letra 16 num celular de 360 de largura, 6 entre parágrafos, 52 no mínimo por alternativa.
    const linhas = (s: string, largura: number) => Math.ceil(s.length / largura) * 23;
    const enunciado = (e: string) => e.split("\n\n").reduce((n, p) => n + linhas(p, 42) + 6, -6);
    const altura = (q: { e: string; a: string[] }) => 176 + enunciado(q.e) + q.a.reduce((n, a) => n + Math.max(52, linhas(a, 34) + 20), 0);
    const letras = [0, 0, 0, 0, 0];
    let certaMaisLonga = 0;
    for (const q of todas) {
      const onde = `${q.onde}: ${q.e.slice(0, 80)}`;
      expect(q.a, onde).toHaveLength(5);
      expect(new Set(q.a.map((a) => a.toLowerCase().trim().replace(/\.$/, ""))).size, onde).toBe(5);
      expect(enunciados.get(limpo(q.e)), `enunciado repetido, ${onde}`).toBeUndefined();
      enunciados.set(limpo(q.e), q.onde);
      expect(q.x.length, `explicação, ${onde}`).toBeGreaterThanOrEqual(40);
      expect(q.x.length, `explicação, ${onde}`).toBeLessThanOrEqual(260);
      expect(altura(q), `altura, ${onde}`).toBeLessThanOrEqual(700);
      expect(q.a.join("\n"), onde).not.toMatch(/(todas|nenhuma|n\.?d\.?a)\b.*\b(anteriores|acima|alternativas)/i);
      // As alternativas são embaralhadas: a explicação não pode citar a letra.
      expect(q.x, onde).not.toMatch(/\b(alternativa|letra|opção) [A-E]\b/);
      // Itálico colado no parêntese aparece com asterisco na tela do celular.
      expect([q.e, q.x, ...q.a].join("\n"), onde).not.toMatch(/\(\*|\*\)/);
      letras[q.c]++;
      if (q.a.every((a, i) => i === q.c || a.length < q.a[q.c].length)) certaMaisLonga++;
    }
    for (const n of letras) { expect(n / todas.length).toBeGreaterThan(0.14); expect(n / todas.length).toBeLessThan(0.26); }
    // Quem chuta a mais comprida não pode levar vantagem (o acaso daria uma em cinco).
    expect(certaMaisLonga / todas.length).toBeLessThan(0.3);
  });

  it("data sem calendário oficial aparece como previsão", () => {
    E._zerarEstudo();
    expect(E.estadoDoEstudo(0, hoje).proxima).toMatchObject({ previsao: true });
    expect(E.fraseDoEstudo(0, hoje)).toContain("previsão");
  });

  it("sessão, resumo e vídeos saem do pacote, sem chamar a IA", async () => {
    E._zerarEstudo();
    for (const tipo of ["mini", "simulado"] as const) expect((await E.montarSessao({ tipo })).questoes).toHaveLength(tipo === "mini" ? 15 : 45);
    expect((await E.montarSessao({ tipo: "tema", tema: tema("hist") })).questoes.length).toBeGreaterThanOrEqual(5);
    expect((await E.montarSessao({ tipo: "materia", materia: "mat" })).questoes).toHaveLength(10);
    expect(await E.apostila(tema("geo"))).toContain("##");
    expect(await E.questoesEmTexto({ materia: "bio", n: 5 })).toContain("5. [");
    expect(callChat).not.toHaveBeenCalled();
    expect(gerarGemini).not.toHaveBeenCalled();
  });

  it("a leitura marcada com o id da pesquisa antiga vale para a obra do pacote", () => {
    E._zerarEstudo({ lidas: ["a-paixao-segundo-g-h-"] });
    expect(E.copiaDoEstudo([], 0).lidas).toEqual(["a-paixao-segundo-gh"]);
    E.marcarLeitura("a-paixao-segundo-gh", false);
    expect(E.copiaDoEstudo([], 0).lidas).toEqual([]);
  });
});

describe("sessão feita no celular (21/12)", () => {
  const t = tema("fis");
  const questao = { e: "Um carro percorre 100 km em 2 h. Qual a velocidade média?", a: ["50", "40", "30", "20", "10"], c: 0, x: "100 / 2" };
  const s = { id: "c1", tipo: "tema", prova: "fuvest", respostas: [{ id: "p1", tema: t, acertou: true }, { id: "p2", tema: t, acertou: false, questao }, { id: "p3", tema: "sumiu", acertou: true }] };

  it("soma, guarda o erro, vira cartão, marca o plano e não soma duas vezes", () => {
    E._zerarEstudo(); criarCartao.mockClear();
    expect(E.registrarSessao({ ...s, em: Date.now() })).toEqual({ ok: 1, n: 2, repetida: false });
    expect(E.registrarSessao({ ...s, em: Date.now() })).toMatchObject({ repetida: true });
    const c = E.copiaDoEstudo([], 0);
    expect(c.temas[t]).toMatchObject({ ok: 1, n: 2 });
    expect(c.erros).toEqual([{ id: "p2", tema: t, ...questao, r: [[expect.any(Number), 0]] }]);
    expect(c.historico).toHaveLength(1);
    expect(c.vistas).toEqual({ p1: 1, p2: 1 });
    expect(criarCartao).toHaveBeenCalledTimes(1);
  });

  it("sessão de ontem soma, mas não marca o plano de hoje", () => {
    E._zerarEstudo({ temas: { [t]: { ok: 0, n: 5, em: 1 } } });
    E.registrarSessao({ ...s, id: "c2", em: Date.now() - 2 * DIA });
    expect(E.copiaDoEstudo([], 0).plano.some((b) => b.feito)).toBe(false);
    E.registrarSessao({ ...s, id: "c3", em: Date.now() });
    expect(E.copiaDoEstudo([], 0).plano.find((b) => b.tema === t)?.feito).toBe(true);
  });

  it("dado inválido é recusado; questão quebrada não entra no caderno", () => {
    E._zerarEstudo();
    for (const ruim of [{}, { ...s, tipo: "x" }, { ...s, respostas: [] }, { ...s, id: "" }]) expect(() => E.registrarSessao(ruim)).toThrow();
    E.registrarSessao({ ...s, respostas: [{ id: "q", tema: t, acertou: false, questao: { e: "a", a: ["1"], c: 9 } }] });
    expect(E.copiaDoEstudo([], 0).erros).toEqual([]);
  });
});
