import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import * as path from "path";
import * as vm from "vm";

// 21/12: os Ajustes em 8 grupos. O perigo é um campo do esquema ficar sem página (some da tela
// sem ninguém notar) ou um id antigo, que a Ely e o Início ainda mandam, cair no vazio.
const js = (f: string) => readFileSync(path.join(__dirname, "../src/renderer/dashboard/js", f), "utf8").replace(/\r\n/g, "\n");

function carregar() {
  const nada = () => undefined;
  const no: any = new Proxy(function () { /* nó de mentira */ }, { get: () => no, apply: () => no, set: () => true });
  const ctx: any = vm.createContext({
    console, localStorage: { getItem: () => null, setItem: nada }, window: { nx: no }, setTimeout: nada, fetch: nada,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: nada },
    escHtml: (t: string) => t, ico: () => "", layoutEl: { dataset: {} }, THEMES: {}, NOME_DO_ESTILO: {},
  });
  vm.runInContext(`${js("ajustes.js")}\n${js("ajustes-paginas.js")}\nthis.S = { AJUSTES, PAGINAS_AJUSTES, AJUSTES_ANTIGOS, AJUSTE_SO_SE, buscarAjustes, partirDica, textoDaImportacao };`, ctx);
  return ctx.S;
}
const S = carregar();
const html = readFileSync(path.join(__dirname, "../src/renderer/dashboard.html"), "utf8");
const campos: string[] = S.AJUSTES.flatMap((g: any) => g.campos.map((c: any) => c.chave));
const nasPaginas: string[] = S.PAGINAS_AJUSTES.flatMap((p: any) => p.blocos.flatMap((b: any) => b.campos ?? []));

describe("Ajustes em páginas", () => {
  it("cada campo do esquema aparece numa página, uma vez só", () => {
    expect([...nasPaginas].sort()).toEqual([...campos].sort());
  });

  it("os nós movidos existem no HTML e as abas dos blocos existem na página", () => {
    for (const p of S.PAGINAS_AJUSTES) for (const b of p.blocos) {
      for (const sel of b.nos ?? []) expect(html, sel).toContain(`id="${/^#([\w-]+)/.exec(sel)![1]}"`);
      if (b.aba) expect(p.abas.map((a: any) => a[0])).toContain(b.aba);
    }
  });

  it("os ids de antes levam a uma página (e aba) que existe", () => {
    for (const [pag, aba] of Object.values(S.AJUSTES_ANTIGOS) as [string, string?][]) {
      const p = S.PAGINAS_AJUSTES.find((x: any) => x.id === pag);
      expect(p, pag).toBeTruthy();
      if (aba) expect(p.abas.map((a: any) => a[0])).toContain(aba);
    }
    const blocos = S.PAGINAS_AJUSTES.flatMap((p: any) => p.blocos.map((b: any) => b.id));
    for (const id of ["celular", "clima", "agenda", "escola", "modos", "comandos"]) expect(blocos).toContain(id);
  });

  it("a busca acha por nome e por sinônimo, sem acento", () => {
    const paginas = (q: string) => S.buscarAjustes(q).map((a: any) => a.pagina);
    expect(paginas("barulho")).toContain("avisos");
    expect(paginas("qr")[0]).toBe("conexao");
    expect(paginas("tema")[0]).toBe("aparencia");
    expect(S.buscarAjustes("animacoes")[0].campo).toBe("movimento");
    expect(paginas("jogo")).toContain("pc");
    expect(S.buscarAjustes("a")).toEqual([]);
  });

  it("a explicação longa mostra a primeira frase; a curta fica inteira", () => {
    expect(S.partirDica("Curta. Duas frases.")).toEqual(["Curta. Duas frases.", ""]);
    const [a, b] = S.partirDica("A primeira frase diz o que muda na prática. O resto explica o porquê, com números e exceções que quase ninguém precisa ler.");
    expect(a).toBe("A primeira frase diz o que muda na prática.");
    expect(b.startsWith("O resto")).toBe(true);
  });

  it("exportar: o texto diz tudo o que a cópia leva, e não promete 'tudo'", () => {
    const html = readFileSync(path.join(__dirname, "../src/renderer/dashboard.html"), "utf8"), secao = html.slice(html.indexOf('id="sec-dados"'), html.indexOf('id="dados-diagnostico"'));
    for (const p of ["planos", "estudo", "gostos", "telas salvas", "comandos", "vigias", "tarefas", "listas", "treinos"]) expect(secao).toContain(p);
    expect(secao).not.toMatch(/exportar tudo/i);
  });

  it("importar cópia: conta planos e estudo, e avisa quando algo ficou de fora", () => {
    const r = { memoria: 1, lembretes: 0, presets: 0, rotinas: 0, conversas: 0, ajustes: 0, planos: 3, estudo: 40 };
    expect(S.textoDaImportacao({ ...r, pulados: 0 })).toMatch(/\+3 planos.*\+40 registros de estudo/);
    expect(S.textoDaImportacao({ ...r, pulados: 0 })).not.toMatch(/não entr/);
    expect(S.textoDaImportacao({ ...r, pulados: 2 })).toMatch(/^2 itens não entraram \(arquivo com defeito ou sem espaço aqui\)\./);
    expect(S.textoDaImportacao({ ...r, pulados: 1 })).toMatch(/^1 item não entrou \(arquivo com defeito ou sem espaço aqui\)\./);
  });
});
