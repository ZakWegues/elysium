import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { paraEnviar } from "../src/compartilhado/treinoAtivo";
import { ligarOsDois, temCelular, type DoisLados, type Rede } from "./apoio/doisLados";

/**
 * 26/12: 50 combinações de mudança nos dois aparelhos com o celular sem internet e o PC mexendo ao
 * mesmo tempo, com as funções de verdade dos dois lados. Em todas: nada se perde, nada se repete e,
 * no fim, os dois mostram a mesma coisa.
 */
const SEG = new Date(2026, 11, 28, 10, 0, 0).getTime(); // segunda-feira, 10h
const DIA = 86_400_000;

type Ids = Record<string, string>;
interface Cena {
  nome: string;
  /** O que já existe nos dois antes de a internet cair. Devolve os ids. */
  antes?: () => Promise<Ids>;
  /** Cada passo acontece um minuto depois do outro. `c` = celular sem internet, `p` = PC. */
  passos: ["c" | "p", (i: Ids) => unknown][];
  /** Quanto tempo passa até o PC voltar ao alcance (padrão: 1 min). */
  volta?: number;
  /** Como a rede volta, tentativa a tentativa, antes do "ok". */
  rede?: Rede[];
  /** Fecha e abre o app do celular antes de voltar a internet. */
  reabre?: boolean;
  confere: (e: Estado, i: Ids) => void;
}
interface Estado { tarefas: any[]; planos: any[]; habitos: any[]; listas: any[]; academia: any; ativo: any; ativoCel: any }

describe.skipIf(!temCelular)("sincronia dos dois lados", () => {
  let d: DoisLados;
  let agora = SEG;
  const anda = (ms = 60_000) => { agora += ms; vi.setSystemTime(agora); };
  beforeAll(async () => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(SEG); d = await ligarOsDois(); }, 60_000);
  afterAll(() => { vi.useRealTimers(); });

  const c = (m: string, p: Record<string, unknown>) => d.hoje.mudarHoje(d.pareado, m, p);
  const pc = (m: string, p: Record<string, unknown> = {}) => d.pc(m, p);
  const criarT = async (texto: string, mais = {}) => (await pc("tarefas.criar", { texto, ...mais })).tarefa.id as string;
  const plano = async (itens: string[]) => {
    const { criarPlano } = await import("../src/services/planos");
    return criarPlano({ titulo: "Viagem", modelo: "checklist", itens: itens.map((titulo) => ({ titulo })) });
  };
  const comPlano = (...itens: string[]) => async () => { const p = await plano(itens); return { p: p.id, ...Object.fromEntries(p.itens.map((x, k) => [`i${k}`, x.id])) }; };
  const habito = async () => ({ h: (await pc("habitos.save", { nome: "Leitura" })).habito.id as string });
  const FICHA = [
    { nome: "Treino A", exercicios: [{ nome: "Supino reto", series: 3, reps: "8–10" }, { nome: "Rosca direta", series: 3, reps: "10–12" }] },
    { nome: "Treino B", exercicios: [{ nome: "Leg press", series: 3, reps: "8–10" }] },
  ];
  const ficha = async () => { await pc("academia.salvarFicha", { treinos: FICHA }); const t = (await pc("academia.copia")).treinos; return { a: t[0].id, b: t[1].id }; };
  const feito = (id: string, series: number, mais: Record<string, unknown> = {}) => ({ id, nome: "Treino A", inicio: SEG, fim: SEG + 3600_000, exercicios: [{ nome: "Supino reto", series: Array.from({ length: series }, () => ({ tipo: "normal", reps: 8, kg: 40 })) }], ...mais });
  const naFicha = (treinos: any[], id: string, f: (t: any) => any) => treinos.map((t) => (t.id === id ? f(structuredClone(t)) : t));
  const copiaCel = () => JSON.parse(d.disco.get("academia-copia")!);
  const marcar = async (ex: number, s: number, feita = true) => {
    const a = structuredClone(d.academia.treinoAtivoAgora());
    Object.assign(a.exercicios[ex].series[s], feita ? { feita: true, reps: 8, kg: 40 } : { feita: false });
    a.ultimaSerieEm = agora;
    d.academia.definirAtivo(a);
  };
  const marcarPc = async (ex: number, s: number) => {
    const a = structuredClone((await pc("academia.andamento", { de: "pc" })).andamento);
    Object.assign(a.exercicios[ex].series[s], { feita: true, reps: 8, kg: 40 });
    await pc("academia.andamento", { de: "pc", treino: { ...a, rev: a.rev + 1, vc: { c: a.vc?.c ?? 0, p: (a.vc?.p ?? 0) + 1 } } });
  };
  /** O que a tela do celular faz em "Salvar treino". */
  const terminar = async () => {
    const a = d.academia.treinoAtivoAgora();
    d.academia.definirAtivo(null);
    await d.academia.salvarTreinoFeito(d.pareado, paraEnviar(a, a.inicio, agora), a);
  };
  const comecado = async () => { const i = await ficha(); await pc("academia.iniciar", { treino: "Treino A" }); await d.academia.sincronizarAndamento(d.pareado); return i; };
  const feitas = (a: any) => a.exercicios.flatMap((e: any, x: number) => e.series.flatMap((s: any, k: number) => (s.feita ? [`${x}.${k}`] : [])));

  const cenas: Cena[] = [
    // ── tarefas ──
    { nome: "tarefa anotada na rua", passos: [["c", () => c("tarefas.criar", { texto: "Comprar tinta" })]],
      confere: (e) => expect(e.tarefas.map((t) => t.texto)).toEqual(["Comprar tinta"]) },
    { nome: "o PC anotou, mas a resposta se perdeu: não repete", rede: ["muda", "muda"], passos: [["c", () => c("tarefas.criar", { texto: "Comprar tinta" })]],
      confere: (e) => expect(e.tarefas).toHaveLength(1) },
    { nome: "resposta perdida e o PC já apagou: não ressuscita", passos: [["c", async () => { d.estado.rede = "muda"; await c("tarefas.criar", { texto: "Comprar tinta" }); d.estado.rede = "fora"; }], ["p", async () => { for (const t of (await pc("tarefas.list")).tarefas) await pc("tarefas.delete", { id: t.id }); }]],
      confere: (e) => expect(e.tarefas).toEqual([]) },
    { nome: "duas tarefas na rua e uma no PC", passos: [["c", () => c("tarefas.criar", { texto: "Um" })], ["p", () => criarT("Dois")], ["c", () => c("tarefas.criar", { texto: "Três" })]],
      confere: (e) => expect(e.tarefas.map((t) => t.texto).sort()).toEqual(["Dois", "Três", "Um"]) },
    { nome: "a mesma tarefa anotada nos dois vira uma só", passos: [["c", () => c("tarefas.criar", { texto: "Pagar a luz" })], ["p", () => criarT("Pagar a luz")]],
      confere: (e) => expect(e.tarefas).toHaveLength(1) },
    { nome: "criar e concluir na rua", passos: [["c", async () => { await c("tarefas.criar", { texto: "Ligar" }); await c("tarefas.concluir", { id: d.hoje.copiaDoHoje().tarefas.at(-1).id }); }]],
      confere: (e) => { expect(e.tarefas).toHaveLength(1); expect(e.tarefas[0].feita).toBe(true); } },
    { nome: "concluir e reabrir na rua: vale o último toque", antes: async () => ({ t: await criarT("Lavar") }), passos: [["c", (i) => c("tarefas.concluir", { id: i.t })], ["c", (i) => c("tarefas.reabrir", { id: i.t })]],
      confere: (e) => expect(e.tarefas[0].feita).toBe(false) },
    { nome: "concluir, reabrir e concluir na rua", antes: async () => ({ t: await criarT("Lavar") }), passos: [["c", (i) => c("tarefas.concluir", { id: i.t })], ["c", (i) => c("tarefas.reabrir", { id: i.t })], ["c", (i) => c("tarefas.concluir", { id: i.t })]],
      confere: (e) => expect(e.tarefas[0].feita).toBe(true) },
    { nome: "concluída nos dois lados: uma vez só, com a hora da rua", antes: async () => ({ t: await criarT("Regar", { quando: "2026-12-28T18:00", repete: "diaria" }) }), passos: [["c", (i) => c("tarefas.concluir", { id: i.t })], ["p", (i) => pc("tarefas.concluir", { id: i.t })]],
      confere: (e) => { expect(e.tarefas.filter((t) => !t.feita)).toHaveLength(1); expect(e.tarefas.filter((t) => t.feita)).toHaveLength(1); } },
    { nome: "o que faltou, escrito na rua, não some se o PC já concluiu", antes: async () => ({ t: await criarT("Trabalho") }), passos: [["p", (i) => pc("tarefas.concluir", { id: i.t })], ["c", (i) => c("tarefas.concluir", { id: i.t, ressalva: "faltou a parte 3" })]],
      confere: (e) => expect(e.tarefas[0]).toMatchObject({ feita: true, ressalva: "faltou a parte 3" }) },
    { nome: "concluída na rua e com a data mudada depois no PC: valem as duas", antes: async () => ({ t: await criarT("Relatório", { quando: "2026-12-28T18:00" }) }), passos: [["c", (i) => c("tarefas.concluir", { id: i.t })], ["p", (i) => pc("tarefas.editar", { id: i.t, quando: "2026-12-30T18:00" })]],
      confere: (e) => { expect(e.tarefas[0].feita).toBe(true); expect(new Date(e.tarefas[0].prazo).getDate()).toBe(30); } },
    { nome: "concluída na rua e reaberta depois no PC: vale o PC", antes: async () => ({ t: await criarT("Relatório") }), passos: [["c", (i) => c("tarefas.concluir", { id: i.t })], ["p", async (i) => { await pc("tarefas.concluir", { id: i.t }); await pc("tarefas.reabrir", { id: i.t }); }]],
      confere: (e) => expect(e.tarefas[0].feita).toBe(false) },
    { nome: "texto mudado na rua e data mudada no PC: valem os dois", antes: async () => ({ t: await criarT("Relatorio", { quando: "2026-12-28T18:00" }) }), passos: [["c", (i) => c("tarefas.editar", { id: i.t, texto: "Relatório final" })], ["p", (i) => pc("tarefas.editar", { id: i.t, quando: "2026-12-31T18:00" })]],
      confere: (e) => { expect(e.tarefas[0].texto).toBe("Relatório final"); expect(new Date(e.tarefas[0].prazo).getDate()).toBe(31); } },
    { nome: "o dia mudado nos dois: vale o mais novo", antes: async () => ({ t: await criarT("Relatório", { quando: "2026-12-28T18:00" }) }), passos: [["p", (i) => pc("tarefas.editar", { id: i.t, quando: "2026-12-29T18:00" })], ["c", (i) => c("tarefas.editar", { id: i.t, quando: "2027-01-02T18:00" })]],
      confere: (e) => expect(new Date(e.tarefas[0].prazo).getDate()).toBe(2) },
    { nome: "adiar para amanhã na segunda e só sincronizar na terça: continua terça", volta: DIA - 5 * 3600_000, antes: async () => ({ t: await criarT("Academia", { quando: "2026-12-28T18:00" }) }), passos: [["c", (i) => c("tarefas.adiar", { id: i.t, para: "amanha" })]],
      confere: (e) => expect(new Date(e.tarefas[0].prazo).getDate()).toBe(29) },
    { nome: "tarefa com hora que passou antes de sincronizar não some", volta: 8 * 3600_000, passos: [["c", () => c("tarefas.criar", { texto: "Buscar encomenda", quando: "2026-12-28T14:00" })]],
      confere: (e) => { expect(e.tarefas.map((t) => t.texto)).toEqual(["Buscar encomenda"]); expect(new Date(e.tarefas[0].prazo).getHours()).toBe(14); } },
    { nome: "\"amanhã\" escrito na segunda e lido na quarta é terça", volta: 2 * DIA, passos: [["c", () => c("tarefas.criar", { texto: "Prova de física amanhã 14h" })]],
      confere: (e) => { expect(e.tarefas).toHaveLength(1); expect(new Date(e.tarefas[0].prazo).getDate()).toBe(29); } },
    { nome: "apagada no PC e concluída na rua: some nos dois sem travar o resto", antes: async () => ({ t: await criarT("Velha") }), passos: [["p", (i) => pc("tarefas.delete", { id: i.t })], ["c", (i) => c("tarefas.concluir", { id: i.t })], ["c", () => c("tarefas.criar", { texto: "Nova" })]],
      confere: (e) => expect(e.tarefas.map((t) => t.texto)).toEqual(["Nova"]) },
    { nome: "apagada na rua", antes: async () => ({ t: await criarT("Velha") }), passos: [["c", (i) => c("tarefas.delete", { id: i.t })]],
      confere: (e) => expect(e.tarefas).toEqual([]) },
    { nome: "o token venceu no meio: a fila espera", rede: ["token"], passos: [["c", () => c("tarefas.criar", { texto: "Um" })], ["c", () => c("tarefas.criar", { texto: "Dois" })]],
      confere: (e) => expect(e.tarefas).toHaveLength(2) },
    { nome: "o PC pausou o celular ou deu erro: a fila espera", rede: ["pausado", "erro"], passos: [["c", () => c("tarefas.criar", { texto: "Um" })]],
      confere: (e) => expect(e.tarefas).toHaveLength(1) },
    { nome: "app fechado antes de a internet voltar", reabre: true, antes: async () => ({ t: await criarT("Lavar") }), passos: [["c", (i) => c("tarefas.concluir", { id: i.t })], ["c", () => c("tarefas.criar", { texto: "Secar" })]],
      confere: (e) => { expect(e.tarefas).toHaveLength(2); expect(e.tarefas.find((t) => t.texto === "Lavar").feita).toBe(true); } },
    // ── hábitos ──
    { nome: "hábito marcado na rua", antes: habito, passos: [["c", (i) => c("habitos.marcar", { id: i.h, feito: true })]], confere: (e) => expect(e.habitos[0].marcados).toEqual(["2026-12-28"]) },
    { nome: "hábito marcado e desmarcado na rua", antes: habito, passos: [["c", (i) => c("habitos.marcar", { id: i.h, feito: true })], ["c", (i) => c("habitos.marcar", { id: i.h, feito: false })]], confere: (e) => expect(e.habitos[0].marcados).toEqual([]) },
    { nome: "hábito marcado na rua e desmarcado depois no PC", antes: habito, passos: [["c", (i) => c("habitos.marcar", { id: i.h, feito: true })], ["p", async (i) => { await pc("habitos.marcar", { id: i.h, feito: true }); await pc("habitos.marcar", { id: i.h, feito: false }); }]], confere: (e) => expect(e.habitos[0].marcados).toEqual([]) },
    { nome: "hábito desmarcado no PC e marcado depois na rua", antes: habito, passos: [["p", (i) => pc("habitos.marcar", { id: i.h, feito: false })], ["c", (i) => c("habitos.marcar", { id: i.h, feito: true })]], confere: (e) => expect(e.habitos[0].marcados).toEqual(["2026-12-28"]) },
    { nome: "hábito da segunda sincronizado na quarta conta na segunda", volta: 2 * DIA, antes: habito, passos: [["c", (i) => c("habitos.marcar", { id: i.h, feito: true })]], confere: (e) => expect(e.habitos[0].marcados).toEqual(["2026-12-28"]) },
    { nome: "hábito marcado nos dois não conta duas vezes", antes: habito, passos: [["c", (i) => c("habitos.marcar", { id: i.h, feito: true })], ["p", (i) => pc("habitos.marcar", { id: i.h, feito: true })]], confere: (e) => { expect(e.habitos[0].marcados).toEqual(["2026-12-28"]); expect(e.habitos[0].sequencia).toBe(1); } },
    { nome: "hábito renomeado no PC e marcado na rua", antes: habito, passos: [["p", (i) => pc("habitos.save", { id: i.h, nome: "Ler 20 min" })], ["c", (i) => c("habitos.marcar", { id: i.h, feito: true })]], confere: (e) => expect(e.habitos[0]).toMatchObject({ nome: "Ler 20 min", marcados: ["2026-12-28"] }) },
    // ── planos e listas ──
    { nome: "item marcado e desmarcado na rua", antes: comPlano("Mala"), passos: [["c", (i) => c("planos.marcar", { plano: i.p, item: i.i0, feito: true })], ["c", (i) => c("planos.marcar", { plano: i.p, item: i.i0, feito: false })]], confere: (e) => expect(e.planos[0].itens[0].feito).toBe(false) },
    { nome: "item posto e marcado na rua", antes: comPlano("Mala"), passos: [["c", async (i) => { await c("planos.adicionarItem", { plano: i.p, titulo: "Protetor" }); await c("planos.marcar", { plano: i.p, item: d.hoje.copiaDoHoje().planos[0].itens.at(-1).id, feito: true }); }]], confere: (e) => expect(e.planos[0].itens.map((x: any) => [x.titulo, x.feito])).toEqual([["Mala", false], ["Protetor", true]]) },
    { nome: "o mesmo item posto nos dois, com acento diferente, e marcado na rua", antes: comPlano("Mala"), passos: [["p", (i) => pc("planos.adicionarItem", { plano: i.p, titulo: "Oculos" })], ["c", async (i) => { await c("planos.adicionarItem", { plano: i.p, titulo: "Óculos" }); await c("planos.marcar", { plano: i.p, item: d.hoje.copiaDoHoje().planos[0].itens.at(-1).id, feito: true }); }]], confere: (e) => { expect(e.planos[0].itens).toHaveLength(2); expect(e.planos[0].itens[1].feito).toBe(true); } },
    { nome: "marcado na rua e com preço posto depois no PC: valem os dois", antes: comPlano("Mala"), passos: [["c", (i) => c("planos.marcar", { plano: i.p, item: i.i0, feito: true })], ["p", (i) => pc("planos.editarItem", { plano: i.p, item: i.i0, preco: 200 })]], confere: (e) => expect(e.planos[0].itens[0]).toMatchObject({ feito: true, preco: 200 }) },
    { nome: "preço na rua e nome no PC: valem os dois", antes: comPlano("Mala"), passos: [["c", (i) => c("planos.editarItem", { plano: i.p, item: i.i0, preco: 150 })], ["p", (i) => pc("planos.editarItem", { plano: i.p, item: i.i0, titulo: "Mala média" })]], confere: (e) => expect(e.planos[0].itens[0]).toMatchObject({ titulo: "Mala média", preco: 150 }) },
    { nome: "itens diferentes marcados em cada lado", antes: comPlano("Mala", "Passagem"), passos: [["c", (i) => c("planos.marcar", { plano: i.p, item: i.i0, feito: true })], ["p", (i) => pc("planos.marcar", { plano: i.p, item: i.i1, feito: true })]], confere: (e) => expect(e.planos[0].itens.every((x: any) => x.feito)).toBe(true) },
    { nome: "mexer no plano e depois apagar, tudo na rua", antes: comPlano("Mala"), passos: [["c", (i) => c("planos.marcar", { plano: i.p, item: i.i0, feito: true })], ["c", (i) => c("planos.apagar", { id: i.p })]], confere: (e) => expect(e.planos).toEqual([]) },
    { nome: "apagado na rua e mexido depois no PC: fica", antes: comPlano("Mala"), passos: [["c", (i) => c("planos.apagar", { id: i.p })], ["p", (i) => pc("planos.adicionarItem", { plano: i.p, titulo: "Passagem" })]], confere: (e) => expect(e.planos[0].itens).toHaveLength(2) },
    { nome: "lembrete na rua e modelo no PC: valem os dois", antes: comPlano("Mala"), passos: [["c", (i) => c("planos.editar", { id: i.p, lembrete: { hora: "19:00", dias: [1] } })], ["p", (i) => pc("planos.editar", { id: i.p, modelo: "secoes" })]], confere: (e) => { expect(e.planos[0].modelo).toBe("secoes"); expect(e.planos[0].lembrete.hora).toBe("19:00"); } },
    { nome: "lista: o mesmo item nos dois, marcado na rua", passos: [["c", async () => { await c("listas.add", { lista: "Compras", texto: "o leite, pão; café" }); }], ["p", () => pc("listas.add", { lista: "compras", texto: "leite" })]], confere: (e) => expect(e.listas[0].itens.map((x: any) => x.texto).sort()).toEqual(["café", "leite", "pão"]) },
    // ── academia ──
    { nome: "treino feito na rua", antes: ficha, passos: [["c", (i) => d.academia.salvarTreinoFeito(d.pareado, feito("t-000001", 3, { treinoId: i.a }))]], confere: (e) => { expect(e.academia.historico).toHaveLength(1); expect(e.academia.treinosNoMes).toBe(1); } },
    { nome: "treino feito na rua com a resposta perdida: uma vez só", rede: ["muda", "muda"], antes: ficha, passos: [["c", (i) => d.academia.salvarTreinoFeito(d.pareado, feito("t-000002", 3, { treinoId: i.a }))]], confere: (e) => { expect(e.academia.historico).toHaveLength(1); expect(e.academia.historico[0].series).toBe(3); } },
    { nome: "a ficha mudada nos dois, em treinos diferentes: valem as duas", antes: ficha, passos: [["c", (i) => d.academia.salvarFichaNova(d.pareado, naFicha(copiaCel().treinos, i.b, (t) => { t.exercicios[0].series = 5; return t; }))], ["p", async (i) => pc("academia.salvarFicha", { treinos: naFicha((await pc("academia.copia")).treinos, i.a, (t) => { t.exercicios.push({ nome: "Tríceps corda", series: 3, reps: "10–12" }); return t; }) })]],
      confere: (e) => { expect(e.academia.treinos[0].exercicios.map((x: any) => x.nome)).toEqual(["Supino reto", "Rosca direta", "Tríceps corda"]); expect(e.academia.treinos[1].exercicios[0].series).toBe(5); } },
    { nome: "o mesmo treino da ficha mudado nos dois, em exercícios diferentes", antes: ficha, passos: [["p", async (i) => pc("academia.salvarFicha", { treinos: naFicha((await pc("academia.copia")).treinos, i.a, (t) => { t.exercicios[0].series = 4; return t; }) })], ["c", (i) => d.academia.salvarFichaNova(d.pareado, naFicha(copiaCel().treinos, i.a, (t) => { t.exercicios[1].reps = "15–20"; return t; }))]],
      confere: (e) => { expect(e.academia.treinos[0].exercicios[0].series).toBe(4); expect(e.academia.treinos[0].exercicios[1].reps).toBe("15–20"); } },
    { nome: "duas mudanças na ficha na rua e um treino novo no PC", antes: ficha, passos: [["c", (i) => d.academia.salvarFichaNova(d.pareado, naFicha(copiaCel().treinos, i.a, (t) => { t.exercicios.pop(); return t; }))], ["p", async () => pc("academia.salvarFicha", { treinos: [...(await pc("academia.copia")).treinos, { nome: "Treino C", exercicios: [{ nome: "Stiff", series: 3, reps: "8–10" }] }] })], ["c", (i) => d.academia.salvarFichaNova(d.pareado, naFicha(copiaCel().treinos, i.b, (t) => { t.nome = "Pernas"; return t; }))]],
      confere: (e) => expect(e.academia.treinos.map((t: any) => [t.nome, t.exercicios.length])).toEqual([["Treino A", 1], ["Pernas", 1], ["Treino C", 1]]) },
    { nome: "treino editado na rua e apagado antes no PC: não volta sozinho duas vezes", antes: async () => { await pc("academia.salvarTreino", { treino: feito("t-000003", 2) }); return {}; }, passos: [["c", () => d.academia.salvarTreinoFeito(d.pareado, feito("t-000003", 4))], ["p", () => pc("academia.apagarTreino", { id: "t-000003" })]],
      confere: (e) => expect(e.academia.historico).toEqual([]) },
    { nome: "treino em andamento: séries marcadas em cada lado, todas valem", antes: comecado, passos: [["c", () => marcar(0, 0)], ["p", () => marcarPc(0, 1)], ["c", () => marcar(1, 0)], ["p", () => marcarPc(1, 1)]],
      confere: (e) => { expect(feitas(e.ativo).sort()).toEqual(["0.0", "0.1", "1.0", "1.1"]); expect(feitas(e.ativoCel).sort()).toEqual(["0.0", "0.1", "1.0", "1.1"]); } },
    { nome: "série desmarcada na rua continua desmarcada", antes: async () => { const i = await comecado(); await marcar(0, 0); await d.academia.sincronizarAndamento(d.pareado); return i; }, passos: [["c", () => marcar(0, 0, false)]],
      confere: (e) => { expect(feitas(e.ativo)).toEqual([]); expect(feitas(e.ativoCel)).toEqual([]); } },
    { nome: "terminou na rua o treino em que o PC também marcou: nenhuma série some", antes: comecado, passos: [["c", () => marcar(0, 0)], ["p", () => marcarPc(1, 0)], ["c", () => terminar()]],
      confere: (e) => { expect(e.ativo).toBeNull(); expect(e.academia.historico).toHaveLength(1); expect(e.academia.historico[0].exercicios.map((x: any) => x.nome).sort()).toEqual(["Rosca direta", "Supino reto"]); } },
    { nome: "treino da véspera marcado na rua não se perde", volta: DIA, antes: ficha, passos: [["c", (i) => { anda(3600_000); return c("treinos.marcar", { id: i.a, feito: true }); }]],
      confere: (e) => { expect(e.academia.treinosNoMes).toBe(1); expect(e.academia.treinos.find((t: any) => t.id === e.academia.vez).nome).toBe("Treino B"); } },
    { nome: "tudo de uma vez: tarefa, hábito, plano e treino, com a rede caindo e o app reaberto", reabre: true, rede: ["muda", "token", "muda"],
      antes: async () => ({ ...(await comPlano("Mala")()), ...(await habito()), ...(await ficha()), t: await criarT("Lavar") }),
      passos: [["c", (i) => c("tarefas.concluir", { id: i.t })], ["p", (i) => pc("planos.adicionarItem", { plano: i.p, titulo: "Passagem" })], ["c", (i) => c("habitos.marcar", { id: i.h, feito: true })], ["c", (i) => c("planos.marcar", { plano: i.p, item: i.i0, feito: true })], ["p", () => criarT("Secar")], ["c", (i) => d.academia.salvarTreinoFeito(d.pareado, feito("t-000004", 3, { treinoId: i.a }))], ["c", () => c("tarefas.criar", { texto: "Guardar" })]],
      confere: (e) => { expect(e.tarefas.map((t) => [t.texto, t.feita]).sort()).toEqual([["Guardar", false], ["Lavar", true], ["Secar", false]]); expect(e.habitos[0].marcados).toHaveLength(1); expect(e.planos[0].itens.map((x: any) => x.feito)).toEqual([true, false]); expect(e.academia.historico).toHaveLength(1); } },
  ];

  it("são 50", () => expect(cenas).toHaveLength(50));

  beforeEach(async () => {
    agora = SEG; vi.setSystemTime(agora);
    d.estado.rede = "ok"; d.disco.clear(); d.hoje._zerarHoje(); d.academia._zerarAcademia();
    for (const t of (await pc("tarefas.list", { filtro: "todas" })).tarefas) await pc("tarefas.delete", { id: t.id });
    for (const h of (await pc("habitos.list")).habitos) await pc("habitos.delete", { id: h.id });
    for (const p of (await pc("planos.listar")).planos) await pc("planos.apagar", { id: p.id });
    for (const l of (await pc("listas.list")).listas) await pc("listas.delete", { listaId: l.id });
    await pc("academia.cancelar");
    for (const h of (await pc("academia.copia")).historico) await pc("academia.apagarTreino", { id: h.id });
    for (const t of (await pc("academia.copia")).treinos) await pc("treinos.delete", { id: t.id });
  });

  it.each(cenas.map((x) => [x.nome, x] as const))("%s", async (_nome, cena) => {
    const ids = (await cena.antes?.()) ?? {};
    await d.hoje.sincronizarHoje(d.pareado); await d.academia.sincronizarAcademia(d.pareado); await d.academia.sincronizarAndamento(d.pareado);
    d.estado.rede = "fora";
    for (const [, passo] of cena.passos) { anda(); await passo(ids); }
    if (cena.reabre) { d.hoje._zerarHoje(); d.academia._zerarAcademia(); }
    anda(cena.volta);
    for (const rede of [...(cena.rede ?? []), "ok", "ok"] as Rede[]) {
      d.estado.rede = rede; anda(5_000);
      await d.hoje.sincronizarHoje(d.pareado); await d.academia.sincronizarAcademia(d.pareado); await d.academia.sincronizarAndamento(d.pareado);
    }
    const [tarefas, habitos, planos, listas, academia, andamento] = await Promise.all([pc("tarefas.list", { filtro: "todas" }), pc("habitos.list"), pc("planos.listar"), pc("listas.list"), pc("academia.copia"), pc("academia.andamento", { de: "pc" })]);
    const e: Estado = JSON.parse(JSON.stringify({ tarefas: tarefas.tarefas, habitos: habitos.habitos, planos: planos.planos, listas: listas.listas, academia, ativo: andamento.andamento, ativoCel: d.academia.treinoAtivoAgora() }));
    cena.confere(e, ids);
    // Os dois mostram a mesma coisa e nada ficou preso na fila.
    const cel = d.hoje.copiaDoHoje();
    expect(cel.tarefas).toEqual(e.tarefas);
    expect(cel.planos).toEqual(e.planos);
    expect(cel.listas).toEqual(e.listas);
    expect(copiaCel().historico).toEqual(e.academia.historico);
    expect(copiaCel().treinos).toEqual(e.academia.treinos);
    expect(JSON.parse(d.disco.get("hoje-fila") ?? "[]")).toEqual([]);
    expect(JSON.parse(d.disco.get("academia-fila") ?? "[]")).toEqual([]);
    for (const xs of [e.tarefas, e.planos, e.habitos, ...e.planos.map((p) => p.itens)]) expect(new Set(xs.map((x: any) => x.id)).size).toBe(xs.length);
  });
});
