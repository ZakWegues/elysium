import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ shell: {}, BrowserWindow: class {}, session: { fromPartition: () => ({}) } }));
vi.mock("electron-store", () => ({ default: class { private d: Record<string, unknown>; constructor(o: { defaults?: Record<string, unknown> }) { this.d = { ...(o?.defaults ?? {}) }; } get(k: string) { return this.d[k]; } set(k: string, v: unknown) { this.d[k] = v; } } }));
vi.mock("../src/main/config", () => ({ getGoogleCliente: () => ({ id: "", segredo: "" }), cifrarTexto: (t: string) => t, decifrarTexto: (t: string) => t, getApiKey: () => "", getConfig: () => ({}) }));
vi.mock("../src/services/llm", () => ({ callChat: vi.fn() }));
vi.mock("../src/services/planos", () => ({ criarPlano: vi.fn(), obterPlano: vi.fn(), sincronizarItens: vi.fn() }));

const { prazoDe, atividadesDaTurma, itensDoPlanoEtec, fraseDasAtividades, acharAtividade, materiaisDe } = await import("../src/services/classroom");
const { interpretarNsa, faltasQueCabem, fraseDoNsa, enderecoValido } = await import("../src/services/nsa");

const DIA = 86_400_000;

describe("Classroom (20/12)", () => {
  it("prazo do Classroom é UTC; sem hora vira fim do dia", () => {
    expect(new Date(prazoDe({ year: 2026, month: 12, day: 22 }, { hours: 2, minutes: 59 })!).toISOString()).toBe("2026-12-22T02:59:00.000Z");
    expect(new Date(prazoDe({ year: 2026, month: 12, day: 22 })!).toISOString()).toBe("2026-12-22T23:59:00.000Z");
    expect(prazoDe(undefined)).toBeUndefined();
  });

  it("junta atividade com a entrega dele: entregue, atrasada e nota", () => {
    const as = atividadesDaTurma("Matemática", [
      { id: "1", title: "Lista 3", alternateLink: "https://c/1", dueDate: { year: 2026, month: 12, day: 22 }, maxPoints: 10, creationTime: "2026-12-10T10:00:00Z" },
      { id: "2", title: "Resumo", alternateLink: "https://c/2", materials: [{ driveFile: { driveFile: { id: "d1", title: "Texto.pdf" } } }] },
      { id: "3", title: "sem link" },
    ], [
      { courseWorkId: "1", state: "RETURNED", assignedGrade: 9 },
      { courseWorkId: "2", state: "CREATED", late: true },
    ]);
    expect(as).toHaveLength(2);
    expect(as[0]).toMatchObject({ entregue: true, nota: "9/10", materia: "Matemática" });
    expect(as[1]).toMatchObject({ entregue: false, atrasada: true });
    expect(as[1].materiais[0]).toMatchObject({ driveId: "d1", titulo: "Texto.pdf" });
  });

  it("plano ETEC: pendentes + entregues recentes, ordem por prazo, seção = matéria", () => {
    const agora = Date.UTC(2026, 11, 20);
    const base = { materia: "História", materiais: [], tipo: "atividade" as const, criadaEm: agora - 5 * DIA };
    const itens = itensDoPlanoEtec([
      { ...base, id: "a", titulo: "Velha entregue", link: "l1", entregue: true, prazo: agora - 60 * DIA },
      { ...base, id: "b", titulo: "Depois", link: "l2", entregue: false, prazo: agora + 5 * DIA },
      { ...base, id: "c", titulo: "Antes", link: "l3", entregue: false, prazo: agora + DIA },
      { ...base, id: "d", titulo: "Entregue ontem", link: "l4", entregue: true, prazo: agora - DIA, nota: "8" },
      { ...base, id: "e", titulo: "Material", link: "l5", entregue: false, tipo: "material" },
    ], agora);
    expect(itens.map((i) => i.titulo)).toEqual(["Entregue ontem", "Antes", "Depois"]);
    expect(itens[0]).toMatchObject({ feito: true, secao: "História", campos: { Entrega: "Entregue", Nota: "8" } });
  });

  it("frase: pendentes, novas e oferta de plano quando há prova", () => {
    const agora = Date.UTC(2026, 11, 20, 15);
    const f = fraseDasAtividades([
      { id: "1", materia: "Química", titulo: "Prova de estequiometria", link: "x", entregue: false, prazo: agora + 3 * DIA, criadaEm: agora, materiais: [], tipo: "atividade" },
    ], 1, agora);
    expect(f).toMatch(/pendentes no Classroom \(1\)/);
    expect(f).toMatch(/1 nova/);
    expect(f).toMatch(/plano_de_estudo/);
    expect(fraseDasAtividades([], 0, agora)).toMatch(/Nenhuma atividade pendente/);
  });

  it("acha o material pela matéria; sem pista, o mais recente", () => {
    const m = [{ titulo: "a", link: "l" }];
    const as = [
      { id: "1", materia: "Sociologia", titulo: "Texto Weber", link: "1", entregue: false, criadaEm: 1, materiais: m, tipo: "material" as const },
      { id: "2", materia: "Filosofia", titulo: "Kant", link: "2", entregue: false, criadaEm: 2, materiais: m, tipo: "material" as const },
    ];
    expect(acharAtividade(as, "me explica o material de sociologia")?.id).toBe("1");
    expect(acharAtividade(as, "o material")?.id).toBe("2");
    expect(acharAtividade(as, "geografia")).toBeUndefined();
  });

  it("anexos: drive, link, vídeo e formulário", () => {
    expect(materiaisDe([{ link: { url: "https://x" } }, { youtubeVideo: { title: "v", alternateLink: "https://y" } }, { form: { formUrl: "https://f" } }, {}]).map((m) => m.link)).toEqual(["https://x", "https://y", "https://f"]);
  });
});

describe("NSA (20/12)", () => {
  it("limpa o JSON do modelo: menções válidas, números, avisos", () => {
    const l = interpretarNsa({ materias: [{ nome: " Matemática ", mencoes: ["mb", "X", "B"], faltas: 4, aulas: 40, frequencia: 90 }, { nome: "" }, { nome: "Inglês", mencoes: [], faltas: null }], avisos: ["Reunião de pais dia 22", "", 3] }, 1);
    expect(l.materias).toEqual([{ nome: "Matemática", mencoes: ["MB", "B"], faltas: 4, aulas: 40, frequencia: 90 }, { nome: "Inglês", mencoes: [] }]);
    expect(l.avisos).toEqual(["Reunião de pais dia 22"]);
  });

  it("faltas que cabem: 25% das aulas dadas", () => {
    expect(faltasQueCabem({ nome: "x", mencoes: [], faltas: 4, aulas: 40 })).toBe(6);
    expect(faltasQueCabem({ nome: "x", mencoes: [], faltas: 12, aulas: 40 })).toBe(0);
    expect(faltasQueCabem({ nome: "x", mencoes: [] })).toBeNull();
  });

  it("frase avisa I e falta no limite", () => {
    const f = fraseDoNsa({ materias: [{ nome: "Física", mencoes: ["R", "I"], faltas: 9, aulas: 40 }, { nome: "Artes", mencoes: ["MB"] }], avisos: [], lidoEm: Date.UTC(2026, 11, 20) });
    expect(f).toMatch(/Física: R, I; 9 falta\(s\) em 40 aulas; ainda cabem 1/);
    expect(f).toMatch(/Atenção em: Física\./);
    expect(fraseDoNsa({ materias: [], avisos: [], lidoEm: 0 })).toMatch(/não achei/);
  });

  it("endereço: completa https e recusa lixo", () => {
    expect(enderecoValido("nsa.cps.sp.gov.br")).toBe("https://nsa.cps.sp.gov.br/");
    expect(enderecoValido("javascript:alert(1)")).toBeNull();
    expect(enderecoValido("abc")).toBeNull();
  });
});
