import { describe, expect, it } from "vitest";
import { emVaivem, rodar as executar } from "../src/services/lume/tarefa";
import { contaNaCalculadora } from "../src/services/lume/conta";

/** Mãos de mentira com uma janela na frente; `ctrl+n` no Bloco de notas abre uma aba vazia. */
function mesa(titulo: string, processo: string, focado: Record<string, unknown>, valor = "", abreAba = true) {
  const ordens: string[] = []; let t = titulo, v = valor;
  const maos = { pedir: async (c: string, d: Record<string, unknown> = {}) => {
    if (c === "tecla") { ordens.push(String(d.combo)); if (d.combo === "ctrl+n" && abreAba) { t = "Sem título - Bloco de notas"; v = ""; } }
    if (c === "escrever") ordens.push(`escreveu ${JSON.stringify(d.texto)}`);
    if (c === "janela") return { titulo: t, processo, elementos: focado.tipo === "Document" ? [{ id: 1, tipo: "Document", nome: focado.nome, valor: v, foco: true, x: 5, y: 5, l: 0, t: 0, w: 9, h: 9 }] : [] };
    if (c === "focado") return { ...focado, processo, titulo: t };
    return c === "foto" ? { jpg: "", w: 1000, h: 1000 } : c === "ponto" ? { nome: "" } : {};
  } };
  const rodar = (pedido: string, passos: unknown[], mais: Record<string, unknown> = {}) => executar({ pedido, conversa: [], maos, sinal: new AbortController().signal, pid: 1, cor: "#fff", ms: 1, avisar() {}, desenhar() {},
    atalho: async (j: never) => contaNaCalculadora(pedido, j), ocupado: async () => "", abrir: async () => null, icones: async () => [], confirmar: async () => true, perguntar: async () => "", liberarPonto: async () => {}, semEsc: async (_t: string, f: () => Promise<unknown>) => { await f(); },
    pensar: async (_d: unknown, _s: unknown, ler: (x: unknown) => unknown) => ler(passos.shift() ?? { acao: "concluir", fala: "Pronto." }), ...mais } as never);
  return { ordens, rodar };
}
const editor = { nome: "Editor de texto", tipo: "Document" }, escreve = () => [{ acao: "escrever", texto: "comprar pão", fala: "Escrevendo" }];

describe("escrever no lugar certo", () => {
  it("abriu o Bloco de notas e veio um arquivo dele: escreve numa aba nova, e não dentro do arquivo", async () => {
    const m = mesa("regras.js - Bloco de notas", "Notepad", editor, "const a = 1;");
    await m.rodar("escreve comprar pão", escreve(), { contexto: "Já feito: Abri Bloco de notas." });
    expect(m.ordens.slice(0, 2)).toEqual(["ctrl+n", 'escreveu "comprar pão"']);
  });
  it("a aba nova não abriu: não escreve nada", async () => {
    const m = mesa("regras.js - Bloco de notas", "Notepad", editor, "const a = 1;", false);
    await m.rodar("escreve comprar pão no bloco de notas", escreve());
    expect(m.ordens.join()).not.toContain("escreveu");
  });
  it("ele falou do arquivo, ou a nota ainda não foi salva: escreve ali mesmo", async () => {
    for (const [t, p] of [["compras.txt - Bloco de notas", "abre o bloco de notas e escreve comprar pão no final do arquivo"], ["compras.txt - Bloco de notas", "escreve comprar pão no compras do bloco de notas"], ["Sem título - Bloco de notas", "abre o bloco de notas e escreve comprar pão"], ["compras.txt - Bloco de notas", "escreve comprar pão"]]) {
      const m = mesa(t, "Notepad", editor, "leite"); await m.rodar(p, escreve()); expect(m.ordens.join(), p).not.toContain("ctrl+n"); expect(m.ordens.join(), p).toContain("comprar pão");
    }
  });
  it("Calculadora com o cursor num botão: digita a conta do mesmo jeito", async () => {
    const m = mesa("Calculadora", "ApplicationFrameHost", { nome: "Igual a", tipo: "Button" });
    const r = await m.rodar("faz 12 vezes 8", [], { confirmar: async (t: string) => { m.ordens.push(`perguntou ${t}`); return false; } });
    expect(m.ordens).toEqual(["esc", 'escreveu "12*8"', "enter"]); expect(r.texto).toBe("12 × 8 = 96.");
  });
  it("indo e voltando entre dois botões: para em vez de insistir até acabar o tempo", async () => {
    expect(emVaivem(["C", "1", "C", "1", "C", "1"])).toBe(true); expect(emVaivem(["1", "1", "1", "1", "1", "1"])).toBe(false); expect(emVaivem(["C", "1", "2", "C", "1", "2"])).toBe(false);
    const m = mesa("Contas", "app", { nome: "", tipo: "Pane" }); let n = 0;
    const r = await m.rodar("soma os valores da planilha", [], { pensar: async (_d: unknown, _s: unknown, ler: (x: unknown) => unknown) => { n++; return ler({ acao: "clicar", x: n % 2 ? 100 : 700, y: 300, alvo: n % 2 ? "Limpar" : "Um", fala: "Clicando" }); } });
    expect(r.fim).not.toBe("feito"); expect(n).toBeLessThan(20);
  });
});
