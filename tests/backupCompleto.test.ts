import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Backup } from "../src/services/backup";

/**
 * 25/12: a cópia de segurança em pastas de mentira, com arquivo de verdade no disco. O dublê dos
 * outros testes guarda na memória; aqui cada "PC" é uma pasta, lida de novo a cada consulta.
 */
const pc = vi.hoisted(() => ({ pasta: "", cheio: false }));
/** Disco que enche no meio da gravação da cópia: deixa um pedaço e falha. */
vi.mock("node:fs", async (original) => {
  const f = await original<typeof import("node:fs")>();
  return { ...f, writeFileSync: (p: string, x: string, ...r: never[]) => {
    if (!pc.cheio) return f.writeFileSync(p, x, ...r);
    f.writeFileSync(p, x.slice(0, 50)); throw new Error("ENOSPC: no space left on device, write");
  } };
});
vi.mock("electron-store", async () => {
  const f = await import("node:fs"), p = await import("node:path");
  return {
    default: class {
      private arq: string; private padrao: Record<string, unknown>;
      constructor(o: { name: string; defaults?: Record<string, unknown> }) { this.arq = p.join(pc.pasta, `${o.name}.json`); this.padrao = o.defaults ?? {}; }
      get store(): Record<string, unknown> { try { return { ...structuredClone(this.padrao), ...JSON.parse(f.readFileSync(this.arq, "utf8")) }; } catch { return structuredClone(this.padrao); } }
      get(k: string, d?: unknown) { const s = this.store; return k in s ? s[k] : d; }
      set(k: string, x: unknown) { f.writeFileSync(this.arq, JSON.stringify({ ...this.store, [k]: x })); }
      delete(k: string) { const s = this.store; delete s[k]; f.writeFileSync(this.arq, JSON.stringify(s)); }
    },
  };
});

const DIA = 86_400_000, AGORA = Date.now();
/** Como cada parte fica guardada no disco. */
const CHEIO: Record<string, Record<string, unknown>> = {
  planos: { planos: [{ id: "p1", titulo: "Viagem", tipo: "evento", emoji: "x", itens: [{ id: "i1", titulo: "Mala", feito: true }], criadoEm: 1, atualizadoEm: 2 }] },
  estudo: { temas: { "mat-1": { ok: 7, n: 10, em: 5 } }, erros: [{ tema: "mat-1", enunciado: "2+2?", alternativas: ["3", "4"], certa: 1, explicacao: "soma" }], vistas: { a: 1 }, historico: [{ tipo: "mini", prova: "enem", ok: 7, n: 10, em: 5 }], redacoes: [{ em: 6, prova: "enem", nota: 800, max: 1000, resumo: "boa" }], lidas: ["livro"], registradas: ["s1"] },
  gostos: { gostos: { estilos: { rock: 1 }, artistas: { fulano: { nome: "Fulano", valor: 1 } }, musicas: { 9: { valor: -1, titulo: "t", artista: "a" } }, escutados: {}, aprendidos: [] } },
  "comandos-ia": { meus: [{ id: "c-1", nome: "Resumo curto", instrucao: "resuma" }] },
  "telas-salvas": { telas: [{ id: "abc", titulo: "Mala", programa: "Hero(\"Mala\")", estado: { x: 1 }, em: 3 }] },
  vigias: { vigias: [{ id: "v1", tipo: "web", alvo: "jogo sair", criadoEm: AGORA, intervaloMs: 1 }] },
  corpo: { treinos: [{ id: "t1", nome: "A", exercicios: [], ordem: 0 }], feitos: [{ id: "f1", treinoId: "t1", dia: "2026-12-20" }], pesos: [{ dia: "2026-12-20", kg: 70 }], corridas: [{ dia: "2026-12-21", minutos: 20 }], registros: [{ dia: "2026-12-20", exercicio: "Supino", kg: 40 }], encerrados: ["e1"], sessoes: [{ id: "s9" }], fichaAnterior: [{ id: "t0", nome: "Velha", exercicios: [], ordem: 0 }] },
};

async function ligar(pasta: string) {
  pc.pasta = pasta;
  vi.resetModules();
  return {
    backup: await import("../src/services/backup"),
    memoria: await import("../src/services/memoryStore"),
    lembretes: await import("../src/services/scheduler"),
    rotinas: await import("../src/services/rotinas"),
    conversas: await import("../src/services/chatSessionsStore"),
    listas: await import("../src/services/listas"),
    tarefas: await import("../src/services/tarefas"),
    cartoes: await import("../src/services/cartoes"),
    modos: await import("../src/services/modos"),
    presets: await import("../src/services/presetsStore"),
    config: await import("../src/main/config"),
  };
}

const guardar = (pasta: string, dados: Record<string, unknown>) => { for (const [n, d] of Object.entries(dados)) fs.writeFileSync(path.join(pasta, `${n}.json`), JSON.stringify(d)); };

/** Um PC com tudo dentro. */
async function pcCheio(pasta: string) {
  guardar(pasta, { ...CHEIO, habitos: { habitos: [{ id: "h1", nome: "Ler", criadoEm: 1, feitos: ["2026-12-20"] }], metas: [{ id: "m1", titulo: "Livros", alvo: 12, progresso: 3, criadaEm: 1 }] }, episodios: { episodios: [{ id: "e1", em: AGORA - DIA, resumo: "falamos da prova", assuntos: ["prova"], pendencias: [], perguntado: false }] } });
  const a = await ligar(pasta);
  a.memoria.addFact("gosta de café forte");
  const l = a.lembretes.createReminder({ text: "prova", dueAt: AGORA + 2 * DIA });
  a.tarefas.criarTarefa({ texto: "prova", prazo: l.dueAt, lembreteIds: [l.id], origem: "lembrete" });
  a.rotinas.salvarRotina({ nome: "Bom dia", texto: "como está o tempo", hora: "07:30" });
  a.conversas.saveSession({ id: "s1", title: "Oi", createdAt: 1, updatedAt: 2, favorite: true, messages: [{ id: "m1", from: "me", text: "oi", ts: 1 }] });
  a.listas.adicionarNaLista("Compras", ["leite", "ovo"]);
  a.cartoes.criarCartao("capital da França", "Paris");
  a.modos.salvarModoMeu({ nome: "Pirata", instrucao: "Fale como um pirata em todas as respostas." });
  a.presets.savePreset("foco total", { description: "Foco", actions: [{ action: "volume_set", value: 10 }] } as never);
  a.config.setOverride({ voice: "pt-BR-ThalitaMultilingualNeural" } as never);
  return a;
}

/** Sem o que muda de propósito: a hora da cópia e os números internos que o outro PC cria de novo. */
function comparavel(b: Backup) {
  const semId = <T extends object>(x: T) => ({ ...x, id: undefined });
  return JSON.parse(JSON.stringify({
    ...b, criadoEm: 0, lembretes: b.lembretes.map(semId), modos: b.modos?.map(semId), cartoes: b.cartoes?.map((c) => ({ ...semId(c), criadoEm: 0 })), rotinas: b.rotinas.map((r) => ({ ...r, criadaEm: 0 })),
    tarefas: b.tarefas?.map((t) => ({ ...t, lembreteIds: t.lembreteIds?.length })),
    listas: b.listas?.map((l) => ({ nome: l.nome, itens: l.itens.map((i) => i.texto) })),
  }));
}

let raiz = "";
const nova = (n: string) => { const p = path.join(raiz, n); fs.mkdirSync(p); return p; };
beforeEach(() => { pc.cheio = false; raiz = fs.mkdtempSync(path.join(os.tmpdir(), "ely-copia-")); });
afterEach(() => { fs.rmSync(raiz, { recursive: true, force: true }); });

describe("cópia de segurança, ida e volta em disco (25/12)", { timeout: 30_000 }, () => {
  it("restaurada num PC vazio, fica tudo igual", async () => {
    const a = await pcCheio(nova("a"));
    const copia = a.backup.montarBackup(), arq = path.join(raiz, "copia.json");
    fs.writeFileSync(arq, JSON.stringify(copia, null, 2));
    for (const [nome, dados] of Object.entries(CHEIO)) if (nome !== "corpo") expect(copia.inteiros?.[nome], nome).toMatchObject(dados);

    const b = await ligar(nova("b"));
    const r = b.backup.aplicarBackup(b.backup.lerBackup(JSON.parse(fs.readFileSync(arq, "utf8"))));
    expect(r.pulados).toBe(0);
    expect(comparavel(b.backup.montarBackup())).toEqual(comparavel(copia));

    // Duas vezes não duplica.
    b.backup.aplicarBackup(b.backup.lerBackup(JSON.parse(fs.readFileSync(arq, "utf8"))));
    expect(comparavel(b.backup.montarBackup())).toEqual(comparavel(copia));
  });

  it("num PC em uso, soma: o que já estava aqui ganha", async () => {
    const copia = (await pcCheio(nova("a"))).backup.montarBackup();
    const p = nova("b");
    guardar(p, {
      planos: { planos: [{ ...(CHEIO.planos.planos as object[])[0], titulo: "Viagem de agora" }, { id: "p2", titulo: "Outro", tipo: "geral", emoji: "x", itens: [], criadoEm: 1, atualizadoEm: 1 }] },
      estudo: { temas: { "mat-1": { ok: 1, n: 20, em: 9 } } },
    });
    const b = await ligar(p);
    b.backup.aplicarBackup(b.backup.lerBackup(copia));
    const d = b.backup.montarBackup().inteiros!;
    expect((d.planos.planos as { titulo: string }[]).map((x) => x.titulo)).toEqual(["Viagem de agora", "Outro"]);
    expect(d.estudo).toMatchObject({ temas: { "mat-1": { ok: 1, n: 20, em: 9 } }, historico: CHEIO.estudo.historico });
  });

  it("arquivo estragado não muda nada do que está aqui", async () => {
    const p = nova("a"), a = await pcCheio(p);
    const antes = comparavel(a.backup.montarBackup()), texto = JSON.stringify(a.backup.montarBackup());
    expect(() => a.backup.lerBackup(JSON.parse(texto.slice(0, texto.length / 2)))).toThrow();
    for (const x of [null, [], "x", {}, { formato: "elysium-backup", versao: 9 }]) expect(() => a.backup.lerBackup(x)).toThrow();
    // Casca certa e miolo trocado: cada parte vira lixo, nada quebra e nada some.
    const lixo: unknown[] = [null, 7, "x", {}, [null, 3, "x", {}, { id: 1 }, { id: "z" }]];
    for (const l of lixo) {
      const b: Record<string, unknown> = {};
      for (const k of Object.keys(JSON.parse(texto))) if (k !== "memoria") b[k] = l; // frase solta é memória válida
      a.backup.aplicarBackup(a.backup.lerBackup({ ...b, inteiros: { planos: { planos: l }, estudo: { temas: l, erros: l }, gostos: { gostos: l }, "telas-salvas": l, desconhecido: { x: 1 } }, formato: "elysium-backup", versao: 1, ajustes: {} }));
      expect(comparavel(a.backup.montarBackup())).toEqual(antes);
    }
    expect(fs.existsSync(path.join(p, "desconhecido.json"))).toBe(false);
  });

  const soInteiros = (inteiros: object) => ({ formato: "elysium-backup", versao: 1, inteiros });

  it("listas da mais nova para a mais velha: o que está aqui não some na próxima vez que ele salvar", async () => {
    const p = nova("a");
    const aprendido = (n: string, em: number) => ({ tipo: "artista", nome: n, valor: 1, em });
    guardar(p, {
      "telas-salvas": { telas: Array.from({ length: 25 }, (_, i) => ({ id: `a${i}`, titulo: `daqui ${i}`, programa: "x", em: 100 - i })) },
      gostos: { gostos: { estilos: {}, artistas: {}, musicas: {}, escutados: {}, aprendidos: Array.from({ length: 70 }, (_, i) => aprendido(`daqui ${i}`, 100 - i)) } },
    });
    const a = await ligar(p), telas = await import("../src/services/telasSalvas"), gostos = await import("../src/services/gostos");
    a.backup.aplicarBackup(a.backup.lerBackup(soInteiros({
      "telas-salvas": { telas: Array.from({ length: 20 }, (_, i) => ({ id: `c${i}`, titulo: `cópia ${i}`, programa: "x", em: 1 })) },
      gostos: { gostos: { aprendidos: Array.from({ length: 30 }, (_, i) => aprendido(`cópia ${i}`, 1)) } },
    })));
    telas.salvarTela("nova"); gostos.aprender({ tipo: "artista", nome: "nova" }, 1);
    expect(telas.listarTelasSalvas().filter((t) => t.titulo.startsWith("daqui"))).toHaveLength(25);
    expect(gostos.lerGostos().aprendidos!.filter((x) => x.nome.startsWith("daqui"))).toHaveLength(70);
  });

  it("item torto fica fora, conta, e nada quebra depois", async () => {
    const a = await ligar(nova("a"));
    const planos = await import("../src/services/planos"), estudo = await import("../src/services/estudo"), gostos = await import("../src/services/gostos");
    const r = a.backup.aplicarBackup(a.backup.lerBackup(soInteiros({
      planos: { planos: [{ id: "x", titulo: "torto", itens: "abc" }, { id: "y", titulo: "torto", itens: [{ titulo: 5 }] }, { id: "z", titulo: "bom", itens: [{ id: "1", titulo: "a", feito: false }] }] },
      estudo: { lidas: [5, { a: 1 }, "livro"], registradas: [null, "s"], temas: { a: null, b: 5, c: { ok: 1, n: 2, em: 3 } }, vistas: "x", erros: [{ enunciado: 5, alternativas: "x" }] },
      gostos: { gostos: { estilos: "abc", artistas: { a: null, b: { nome: "B", valor: 1 } }, musicas: { 1: 7 }, escutados: { x: [] }, aprendidos: [{ tipo: "artista" }] } },
      vigias: { vigias: [{ id: "v", tipo: "web", alvo: 5 }] }, "comandos-ia": { meus: [{ id: "c", nome: 5, instrucao: 7 }] },
    })));
    expect(r.pulados).toBe(2 + 2 + 1 + 2 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1);
    expect(r).toMatchObject({ planos: 1, estudo: 3 });
    expect(planos.listarPlanos().map((x) => x.titulo)).toEqual(["bom"]);
    expect(planos.listarPlanos().map((x) => planos.progresso(x))).toHaveLength(1);
    expect(() => estudo.planoDeHoje()).not.toThrow();
    expect(() => gostos.sementes(gostos.lerGostos())).not.toThrow();
    expect(a.backup.montarBackup().inteiros).toMatchObject({ estudo: { lidas: ["livro"], registradas: ["s"], temas: { c: { ok: 1, n: 2, em: 3 } } }, gostos: { gostos: { artistas: { b: { nome: "B", valor: 1 } } } } });
  });

  it("tema do estudo: vale o que tem mais respostas", async () => {
    const p = nova("a");
    guardar(p, { estudo: { temas: { x: { ok: 1, n: 1, em: 9 }, y: { ok: 30, n: 50, em: 9 } } } });
    const a = await ligar(p);
    a.backup.aplicarBackup(a.backup.lerBackup(soInteiros({ estudo: { temas: { x: { ok: 70, n: 100, em: 5 }, y: { ok: 2, n: 3, em: 5 } } } })));
    expect(a.backup.montarBackup().inteiros!.estudo.temas).toEqual({ x: { ok: 70, n: 100, em: 5 }, y: { ok: 30, n: 50, em: 9 } });
  });

  it("exportar por cima de uma cópia: troca inteira, e com disco cheio a anterior fica como estava", async () => {
    const { backup } = await ligar(nova("a")), arq = path.join(raiz, "copia.json");
    fs.writeFileSync(arq, "a cópia de ontem");
    pc.cheio = true;
    expect(() => backup.gravarBackup(arq, backup.montarBackup())).toThrow(/ENOSPC/);
    expect(fs.readFileSync(arq, "utf8")).toBe("a cópia de ontem");
    expect(fs.readdirSync(raiz).filter((x) => x.endsWith(".parcial"))).toEqual([]);
    pc.cheio = false;
    backup.gravarBackup(arq, backup.montarBackup());
    expect(backup.lerBackup(JSON.parse(fs.readFileSync(arq, "utf8"))).versao).toBe(1);
  });

  it("memória e cartões cheios: a cópia só ocupa o lugar que sobra, com o mais novo dela", async () => {
    const p = nova("a"), cartao = (n: string, i: number) => ({ id: n + i, frente: `${n} ${i}`, verso: "v", caixa: 1, proxima: "2026-12-25", origem: "manual", criadoEm: 1, acertos: 0, erros: 0 });
    guardar(p, {
      memory: { facts: Array.from({ length: 55 }, (_, i) => ({ id: `${i}`, text: `daqui ${i}`, createdAt: i })) },
      cartoes: { cartoes: Array.from({ length: 1990 }, (_, i) => cartao("daqui", i)) },
    });
    const a = await ligar(p);
    const r = a.backup.aplicarBackup(a.backup.lerBackup({ formato: "elysium-backup", versao: 1, memoria: ["Daqui 3", ...Array.from({ length: 30 }, (_, i) => `cópia ${i}`)], cartoes: Array.from({ length: 100 }, (_, i) => cartao("cópia", i)) }));
    const fatos = a.memoria.listFacts().map((f) => f.text);
    expect(fatos.filter((x) => x.startsWith("daqui"))).toHaveLength(55);
    expect(fatos.slice(55)).toEqual([25, 26, 27, 28, 29].map((i) => `cópia ${i}`));
    expect(a.cartoes.listarCartoes().filter((c) => c.frente.startsWith("daqui"))).toHaveLength(1990);
    expect(r).toMatchObject({ memoria: 5, cartoes: 10, pulados: 25 });
  });

  it("com ficha aqui: a ficha daqui fica, e o histórico da cópia vem junto, uma vez só", async () => {
    const p = nova("a");
    guardar(p, { corpo: { treinos: [{ id: "novo", nome: "Meu", exercicios: [], ordem: 0 }], pesos: [{ data: "2026-12-24", kg: 71 }] } });
    const a = await ligar(p), corpo = await import("../src/services/corpo");
    const copia = { treinos: [{ id: "velho", nome: "A", exercicios: [], ordem: 0 }], registros: [{ id: "r1", data: "2026-12-01", exercicio: "Supino", series: 1, reps: 10, kg: 40 }], pesos: [{ data: "2026-12-01", kg: 72 }] };
    for (let i = 0; i < 2; i++) a.backup.aplicarBackup(a.backup.lerBackup({ formato: "elysium-backup", versao: 1, corpo: copia }));
    const d = corpo.exportarCorpo();
    expect(d.treinos.map(t => t.id)).toEqual(["novo"]);
    expect(d.registros.map(r => r.id)).toEqual(["r1"]);
    expect(d.pesos.map(x => x.kg)).toEqual([72, 71]);
  });
  it("corpo sem ficha aqui: soma pesos e corridas, e do mesmo dia vale o daqui", async () => {
    const p = nova("a");
    guardar(p, { corpo: { pesos: [{ data: "2026-12-24", kg: 71 }], corridas: [{ id: "c9", data: "2026-12-24", minutos: 9, doPlano: false }], perfil: { atividade: "ativo", objetivo: "ganhar", ajusteKcal: 0, pesoKg: 71 } } });
    const a = await ligar(p), corpo = await import("../src/services/corpo");
    const copia = { treinos: [{ id: "t1", nome: "A", exercicios: [], ordem: 0 }], pesos: [{ data: "2026-12-01", kg: 69 }, { data: "2026-12-24", kg: 60 }], corridas: [{ id: "c1", data: "2026-12-01", minutos: 20, doPlano: true }], perfil: { atividade: "leve", objetivo: "manter", ajusteKcal: 0, pesoKg: 60, idade: 30 } };
    a.backup.aplicarBackup(a.backup.lerBackup({ formato: "elysium-backup", versao: 1, corpo: copia }));
    const d = corpo.exportarCorpo();
    expect(d.treinos).toHaveLength(1);
    expect(d.pesos).toEqual([{ data: "2026-12-01", kg: 69 }, { data: "2026-12-24", kg: 71 }]);
    expect(d.corridas.map((c) => c.id)).toEqual(["c1", "c9"]);
    expect(d.perfil).toMatchObject({ pesoKg: 71, idade: 30, objetivo: "manter", atividade: "leve" });
  });

  it("uma tarefa torta não leva as boas junto", async () => {
    const a = await ligar(nova("a"));
    const r = a.backup.aplicarBackup(a.backup.lerBackup({ formato: "elysium-backup", versao: 1, tarefas: [null, { id: "x", texto: "avisos tortos", lembreteIds: "abc" }, { id: "y", texto: "boa", criadaEm: 1, feita: false }] }));
    expect(a.tarefas.listarTarefasTodas().map((t) => t.texto)).toEqual(["avisos tortos", "boa"]);
    expect(r).toMatchObject({ tarefas: 2, pulados: 1 });
  });
});
