import { beforeEach, describe, expect, it, vi } from "vitest";
import { abreDireto, filaDasTarefas, lerResultado, pedeHermes, promptDaTarefa } from "../src/services/hermes/tarefas";
import { ligarSegundoPlano, pararTarefa, porEmSegundoPlano, responderTarefa, tarefasDeFundo, tarefasDesde, type Andamento, type TarefaDeFundo } from "../src/services/segundoPlano";
import { FERRAMENTAS_DO_HERMES } from "../src/services/mcpElysium";

describe("pedeHermes", () => {
  it.each([
    "cria um documento sobre a Revolução Francesa",
    "Ely, faz uma planilha de gastos do mês pra mim",
    "monta uma apresentação de 8 slides sobre energia solar",
    "me faz um site simples com meu portfólio",
    "escreve um script em python que renomeia fotos",
    "organiza os arquivos da pasta Documentos por tipo",
    "faz uma pesquisa completa sobre bolsas de estudo",
    "usa o hermes pra comparar esses dois notebooks",
  ])("vai: %s", (t) => expect(pedeHermes(t)).toBe(true));
  it.each([
    "como faço um documento no Word?",
    "o que é um site estático?",
    "monta um plano de estudos para a semana",
    "cria um lembrete pra eu entregar o documento",
    "abre o Excel",
    "faz um resumo do meu dia",
    "toca uma música animada",
    "qual o preço da RTX 5070?",
  ])("não vai: %s", (t) => expect(pedeHermes(t)).toBe(false));
});

describe("o que volta do trabalho", () => {
  it("separa a fala dos arquivos e só aceita os que existem", () => {
    const r = lerResultado("Ficou pronto, com 5 páginas.\n\nARQUIVOS:\n- C:\\Docs\\Ely\\Revolução.docx\n- `C:/Docs/nada.docx`\n- ../../fora.txt", (c) => c.endsWith("Revolução.docx"));
    expect(r).toEqual({ fala: "Ficou pronto, com 5 páginas.", arquivos: ["C:\\Docs\\Ely\\Revolução.docx"] });
    expect(lerResultado("Organizei 40 fotos.", () => true)).toEqual({ fala: "Organizei 40 fotos.", arquivos: [] });
  });
  it("documento abre; programa e script só mostram a pasta", () => {
    for (const c of ["a.docx", "b.xlsx", "c.pdf", "index.html"]) expect(abreDireto(c)).toBe(true);
    for (const c of ["a.exe", "b.bat", "c.ps1", "d.py", "e.js", "f.lnk", "g.docm"]) expect(abreDireto(c)).toBe(false);
  });
  it("a fila não leva nada pago", () => {
    const f = filaDasTarefas("gemini-helium", { flash: ["gemini-helium", "gemini-3.6-flash"], lite: ["gemini-helium-lite", "gasto"] }, (m) => m === "gasto", ["x/a:free", "x/pago"]);
    expect(f).toEqual([{ provider: "gemini", model: "gemini-3.6-flash" }, { provider: "gemini", model: "gemini-helium-lite" }, { provider: "openrouter", model: "x/a:free" }]);
  });
  it("o pedido leva a pasta e não deixa apagar", () => {
    const p = promptDaTarefa("faz a planilha", { pasta: "C:\\Docs\\Ely", conversa: "", agora: new Date(2026, 11, 21) });
    expect(p).toContain("C:\\Docs\\Ely"); expect(p).toMatch(/Nunca apague/); expect(p.endsWith("PEDIDO: faz a planilha")).toBe(true);
  });
  it("o Hermes não pode abrir tarefa dele mesmo", () => expect(FERRAMENTAS_DO_HERMES.has("tarefa_no_hermes")).toBe(false));
});

describe("segundo plano", () => {
  let fim: TarefaDeFundo[]; let andamento: Andamento; let resolver: (r: { fala: string; arquivos: string[] }) => void;
  const calma = () => new Promise((r) => setTimeout(r, 0));
  beforeEach(async () => {
    for (const t of tarefasDeFundo()) pararTarefa(t.id);
    await calma();
    fim = [];
    ligarSegundoPlano({
      executar: async (p) => `fiz ${p}`,
      noHermes: (_p, a) => { andamento = a; return new Promise((ok) => { resolver = ok; }); },
      aoTerminar: (t) => fim.push({ ...t }),
    });
  });
  it("conta a etapa e entrega o arquivo", async () => {
    expect(porEmSegundoPlano("cria um site", { tipo: "hermes" })).toMatch(/Tô nisso/);
    andamento.etapa("Pesquisando…");
    expect(tarefasDeFundo()[0]).toMatchObject({ estado: "fazendo", etapa: "Pesquisando…" });
    resolver({ fala: "Pronto.", arquivos: ["C:\\a.html"] });
    await calma();
    expect(fim[0]).toMatchObject({ estado: "pronta", resultado: "Pronto.", arquivos: ["C:\\a.html"], etapa: "" });
  });
  it("Parar encerra sem avisar e libera a fila", async () => {
    porEmSegundoPlano("cria um site", { tipo: "hermes" });
    porEmSegundoPlano("vê o clima");
    const [, primeira] = tarefasDeFundo();
    expect(pararTarefa(primeira.id)).toBe(true);
    expect(andamento.sinal.aborted).toBe(true);
    await calma(); await calma();
    expect(fim.map((t) => t.resultado)).toEqual(["fiz vê o clima"]);
    expect(pararTarefa(primeira.id)).toBe(false);
  });
  it("o que acabou com o painel fora da memória volta, mesmo horas depois; o de antes não", async () => {
    vi.useFakeTimers();
    try {
      const t0 = Date.now() + 86_400_000;
      vi.setSystemTime(t0);
      porEmSegundoPlano("cria um site", { tipo: "hermes" });
      resolver({ fala: "Site pronto.", arquivos: [] });
      await vi.advanceTimersByTimeAsync(0);
      vi.setSystemTime(t0 + 3 * 3_600_000);
      expect(tarefasDeFundo()).toEqual([]);
      expect(tarefasDesde(t0 - 1000).map((t) => t.resultado)).toEqual(["Site pronto."]);
      expect(tarefasDesde(t0 + 1000)).toEqual([]);
    } finally { vi.useRealTimers(); }
  });
  it("a pergunta espera o Sim; sem resposta vale não", async () => {
    porEmSegundoPlano("organiza os arquivos", { tipo: "hermes" });
    const id = tarefasDeFundo()[0].id;
    const p = andamento.perguntar("Vou apagar 3 arquivos.");
    expect(tarefasDeFundo()[0].pergunta).toBe("Vou apagar 3 arquivos.");
    expect(responderTarefa(id, true)).toBe(true);
    expect(await p).toBe(true);
    expect(responderTarefa(id, true)).toBe(false);
    vi.useFakeTimers();
    const q = andamento.perguntar("E este?");
    vi.advanceTimersByTime(11 * 60_000);
    vi.useRealTimers();
    expect(await q).toBe(false);
  });
  it("Parar no meio da pergunta vale não na hora, e a tarefa parada não pergunta mais nada (25/12)", async () => {
    porEmSegundoPlano("organiza os arquivos", { tipo: "hermes" });
    const p = andamento.perguntar("Vou apagar 3 arquivos.");
    pararTarefa(tarefasDeFundo()[0].id);
    const logo = (q: Promise<boolean>) => Promise.race([q, new Promise((ok) => setTimeout(ok, 50, "ficou esperando"))]);
    expect(await logo(p)).toBe(false);
    expect(await logo(andamento.perguntar("E este?"))).toBe(false);
    expect(tarefasDeFundo()[0]).toMatchObject({ estado: "parada", pergunta: null });
  });
});
