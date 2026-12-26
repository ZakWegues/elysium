import { beforeEach, describe, expect, it, vi } from "vitest";
import { abreDireto } from "../src/services/documentos";
import { ligarSegundoPlano, pararTarefa, porEmSegundoPlano, tarefasDeFundo, tarefasDesde, type Andamento, type TarefaDeFundo } from "../src/services/segundoPlano";

describe("o arquivo que volta", () => {
  it("documento abre; programa e script só mostram a pasta", () => {
    for (const c of ["a.docx", "b.xlsx", "c.pdf", "index.html"]) expect(abreDireto(c)).toBe(true);
    for (const c of ["a.exe", "b.bat", "c.ps1", "d.py", "e.js", "f.lnk", "g.docm"]) expect(abreDireto(c)).toBe(false);
  });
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
      documento: (_p, a) => { andamento = a; return new Promise((ok) => { resolver = ok; }); },
      aoTerminar: (t) => fim.push({ ...t }),
    });
  });
  it("conta a etapa e entrega o arquivo", async () => {
    expect(porEmSegundoPlano("cria um site", { tipo: "documento" })).toMatch(/Tô nisso/);
    andamento.etapa("Pesquisando…");
    expect(tarefasDeFundo()[0]).toMatchObject({ estado: "fazendo", etapa: "Pesquisando…" });
    resolver({ fala: "Pronto.", arquivos: ["C:\\a.html"] });
    await calma();
    expect(fim[0]).toMatchObject({ estado: "pronta", resultado: "Pronto.", arquivos: ["C:\\a.html"], etapa: "" });
  });
  it("Parar encerra sem avisar e libera a fila", async () => {
    porEmSegundoPlano("cria um site", { tipo: "documento" });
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
      porEmSegundoPlano("cria um site", { tipo: "documento" });
      resolver({ fala: "Site pronto.", arquivos: [] });
      await vi.advanceTimersByTimeAsync(0);
      vi.setSystemTime(t0 + 3 * 3_600_000);
      expect(tarefasDeFundo()).toEqual([]);
      expect(tarefasDesde(t0 - 1000).map((t) => t.resultado)).toEqual(["Site pronto."]);
      expect(tarefasDesde(t0 + 1000)).toEqual([]);
    } finally { vi.useRealTimers(); }
  });
});
