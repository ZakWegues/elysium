import { readFileSync } from "node:fs";
import vm from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 26/12: o celular responde sem o PC e sobe depois. Aqui os dois lados são os de verdade: o serviço do
// PC e a lógica do celular (NxEstudo, gerada de elysium-m/src/lib).
vi.mock("electron-store", () => ({ default: class { private d: Record<string, unknown>; constructor(o: { defaults?: Record<string, unknown> }) { this.d = JSON.parse(JSON.stringify(o?.defaults ?? {})); } get(k: string) { return this.d[k]; } set(k: string, v: unknown) { this.d[k] = v; } set store(v: Record<string, unknown>) { this.d = v; } } }));
vi.mock("../src/main/config", () => ({ getApiKey: () => "", getConfig: () => ({}) }));
const { callChat } = vi.hoisted(() => ({ callChat: vi.fn() }));
vi.mock("../src/services/llm", () => ({ callChat }));
vi.mock("../src/services/gemini", () => ({ gerarGemini: vi.fn(async () => null) }));

const E = await import("../src/services/estudo");
const C = await import("../src/services/cartoes");

interface Copia { temas: Record<string, { ok: number; n: number }>; erros: { id: string; r?: [number, number][] }[]; historico: unknown[]; vistas: Record<string, number>; redacoes: { id?: string }[] }
interface Celular {
  COPIA_VAZIA: Copia; copiaComSessao(c: Copia, s: unknown): Copia; errosDeHoje(e: Copia["erros"], agora: number): Copia["erros"];
  MODELOS: { prova: string; id: string }[]; comecarSimulado(m: unknown, id: string, titulo: string, c: Copia, extras: unknown[], agora: number): Sessao;
  fecharBloco(s: Sessao, agora: number): { sessao: Sessao; acabou: boolean }; retomar(s: Sessao, agora: number): Sessao; venceuEm(s: Sessao, agora: number): number | null;
  corrigir(s: Sessao, resp: unknown, em: number): { id: string; respostas: { id: string; acertou: boolean }[] };
}
interface Sessao { questoes: { id: string; c: number }[]; resp: Record<string, number | null> }
const N = vm.runInNewContext(`${readFileSync("src/renderer/dashboard/js/gerado/estudo.js", "utf8")};NxEstudo`, { Date, Math }) as Celular;

const DIA = 86_400_000;
const T = "hist-idade-media";
const MEIO_DIA = new Date(new Date().setHours(12, 0, 0, 0)).getTime() - 5 * DIA;
const questao = { e: "Pergunta de teste", a: ["a", "b", "c", "d", "e"], c: 2, x: "Porque sim" };
const sessao = (id: string, em: number, acertou: boolean, tipo = "erros") => ({ id, tipo, prova: "fuvest", em, respostas: [{ id: "q", tema: T, acertou, ...(acertou ? {} : { questao }) }] });
const doPc = (): Copia => JSON.parse(JSON.stringify(E.copiaDoEstudo([], 0))) as Copia;
const resumo = (c: Copia) => ({ temas: c.temas[T] && { ok: c.temas[T].ok, n: c.temas[T].n }, vistas: c.vistas, sessoes: c.historico.length, erros: c.erros.map((e) => ({ id: e.id, r: [...(e.r ?? [])].map((x) => [...x]) })) });

beforeEach(() => { E._zerarEstudo(); callChat.mockReset(); for (const c of C.listarCartoes()) C.apagarCartao(c.id); });

describe("celular sem o PC e depois juntos", () => {
  it("os dois chegam ao mesmo resultado, com reenvio e em qualquer ordem", () => {
    const l = [sessao("c-1", MEIO_DIA, false), sessao("c-2", MEIO_DIA + DIA, true), sessao("c-3", MEIO_DIA + 2 * DIA, false), sessao("c-4", MEIO_DIA + 3 * DIA, true)];
    const celular = l.reduce((c, s) => N.copiaComSessao(c, s), N.COPIA_VAZIA);
    for (const ordem of [[0, 1, 2, 3], [0, 0, 1, 1, 2, 3, 3], [0, 3, 1, 2]]) {
      E._zerarEstudo();
      for (const i of ordem) E.registrarSessao(l[i]);
      expect(resumo(doPc())).toEqual(resumo(celular));
    }
    expect(resumo(celular)).toMatchObject({ temas: { ok: 2, n: 4 }, sessoes: 4 });
  });

  it("um acerto no celular e outro no PC, em dias diferentes, tiram a questão do caderno dos dois", () => {
    E.registrarSessao(sessao("c-1", MEIO_DIA, false));
    E.registrarSessao(sessao("c-2", MEIO_DIA + DIA, true));
    expect(doPc().erros).toHaveLength(1);
    // O celular baixa a cópia, vê que ela não é mais para aquele dia, e o PC responde no seguinte.
    expect(N.errosDeHoje(doPc().erros, MEIO_DIA + DIA)).toHaveLength(0);
    expect(N.errosDeHoje(doPc().erros, MEIO_DIA + 2 * DIA)).toHaveLength(1);
    E.registrarSessao(sessao("p-1", MEIO_DIA + 2 * DIA, true));
    expect(doPc().erros).toEqual([]);
    // Um erro antigo, que o celular só mandou agora, zera só o que veio antes dele.
    E.registrarSessao(sessao("c-0", MEIO_DIA - DIA, false));
    expect(doPc().erros).toEqual([]);
    E.registrarSessao(sessao("c-5", MEIO_DIA + 3 * DIA, false));
    expect(doPc().erros).toHaveLength(1);
  });

  it("o mesmo dia não tira, e o celular antigo (sem horas) não perde o caderno", () => {
    E.registrarSessao(sessao("c-1", MEIO_DIA, false));
    E.registrarSessao(sessao("c-2", MEIO_DIA + 1000, true));
    E.registrarSessao(sessao("c-3", MEIO_DIA + 2000, true));
    expect(doPc().erros).toHaveLength(1);
  });

  it("todo simulado inteiro cabe num envio, e o tempo que acabou com o app fechado conta uma vez", () => {
    for (const m of N.MODELOS) {
      E._zerarEstudo();
      let s = N.comecarSimulado(m, `c-${m.prova}-${m.id}`, "Simulado", N.COPIA_VAZIA, [], MEIO_DIA), agora = MEIO_DIA;
      s.resp[s.questoes[0]!.id] = s.questoes[0]!.c;
      for (;;) {
        agora += 20 * 3_600_000;
        const em = N.venceuEm(s, agora)!, r = N.fecharBloco(s, em);
        s = r.sessao;
        if (r.acabou) { agora = em; break; }
        s = N.retomar(s, agora);
      }
      const feita = N.corrigir(s, s.resp, agora);
      expect(feita.respostas).toHaveLength(s.questoes.length);
      expect(E.registrarSessao(feita)).toEqual({ ok: 1, n: s.questoes.length, repetida: false });
      expect(E.registrarSessao(feita)).toMatchObject({ repetida: true });
      expect(doPc().historico).toHaveLength(1);
    }
  });
});

describe("cartão respondido no celular", () => {
  it("a mesma resposta mandada de novo não conta duas vezes; outra resposta conta", () => {
    const c = C.criarCartao("Frente", "Verso", "quiz")!;
    const um = C.responderCartao(c.id, 1, new Date(), undefined, "op-1")!;
    expect(C.responderCartao(c.id, 1, new Date(), undefined, "op-1")).toEqual(um);
    expect(C.listarCartoes()[0]!.erros).toBe(1);
    expect(C.responderCartao(c.id, 1, new Date(), undefined, "op-2")!.erros).toBe(2);
    expect(C.responderCartao(c.id, 1)!.erros).toBe(3);
  });
});

describe("redação", () => {
  const texto = "A cidade cresceu sem plano e os ônibus não chega aos bairros distantes. ".repeat(6);
  const nota = { criterios: [{ nota: 160, comentario: "Bom" }, { nota: 120 }, { nota: 120 }, { nota: 120 }, { nota: 120 }], trechos: [{ trecho: "os ônibus não chega aos bairros", problema: "Verbo no singular.", sugestao: "os ônibus não chegam aos bairros" }], melhorar: ["Rever a concordância"], resumo: "Boa base." };

  it("corrige, guarda tudo para abrir de novo, e o mesmo pedido não corrige outra vez", async () => {
    callChat.mockResolvedValue(JSON.stringify(nota));
    const c = await E.corrigirRedacao({ prova: "enem", texto, tema: "Transporte", id: "red-1" });
    expect(c).toMatchObject({ id: "red-1", nota: 640, max: 1000, trechos: nota.trechos });
    expect(await E.corrigirRedacao({ prova: "enem", texto, tema: "Transporte", id: "red-1" })).toEqual(c);
    expect(callChat).toHaveBeenCalledTimes(1);
    expect(doPc().redacoes).toMatchObject([{ id: "red-1", tema: "Transporte", nota: 640, criterios: [{ nota: 160 }, {}, {}, {}, {}], melhorar: ["Rever a concordância"] }]);
  });

  it("a nota que o celular deu sem o PC entra pronta, uma vez, na hora em que foi feita", async () => {
    callChat.mockResolvedValue(JSON.stringify(nota));
    await E.corrigirRedacao({ prova: "enem", texto, id: "red-1" });
    callChat.mockClear();
    const em = Date.now() - DIA;
    for (let i = 0; i < 2; i++) await E.corrigirRedacao({ prova: "enem", texto, id: "red-2", em, pronta: nota });
    expect(callChat).not.toHaveBeenCalled();
    expect(doPc().redacoes.map((r) => r.id)).toEqual(["red-2", "red-1"]);
    await expect(E.corrigirRedacao({ prova: "enem", texto, id: "red-3", pronta: "nada" })).rejects.toThrow("inválida");
  });
});
