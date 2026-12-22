import { describe, expect, it, vi } from "vitest";

vi.mock("electron-store", () => ({ default: class { d: Record<string, unknown>; constructor(o?: { defaults?: Record<string, unknown> }) { this.d = { ...(o?.defaults ?? {}) }; } get(k: string, p?: unknown) { return this.d[k] ?? p; } set(k: string, v: unknown) { this.d[k] = v; } } }));

import { carregarValidador, gerarTela, programaParcial, type Gerador } from "../src/services/telaInteligente";
import { gerarGemini, zerarListaGemini } from "../src/services/gemini";

const PROGRAMA = [
  'root = Col([titulo, a, b, c])',
  'titulo = Title("Viagem")',
  'a = Text("Primeiro dia")',
  'b = Text("Segundo dia")',
  'c = Text("Terceiro dia, com \\"b, c\\" no texto")',
].join("\n");

describe("telas aos poucos", () => {
  it("só mostra linhas completas, e espera o primeiro bloco", () => {
    expect(programaParcial('root = Col([a])')).toBeNull();
    expect(programaParcial('root = Col([a])\na = Te')).toBeNull();
    expect(programaParcial('```\nroot = Col([a, b])\r\na = Text("oi")\r\nb = Tex')).toBe('root = Col([a, b])\na = Text("oi")');
  });

  it("manda os pedaços da primeira tentativa e devolve a tela inteira", async () => {
    const gerador: Gerador = async () => ({
      enviar: async (_u, aoPedaco) => { aoPedaco?.(PROGRAMA.slice(0, 90)); return { texto: PROGRAMA, provedor: "teste", modelo: null }; },
      fechar: () => {},
    });
    const partes: string[] = [];
    const t = await gerarTela("mostra uma tela livre da viagem", "Três dias de viagem, um por dia, com o que fazer em cada um deles.".repeat(8), gerador, undefined, undefined, "", (p) => partes.push(p));
    expect(t?.programa).toBe(PROGRAMA);
    expect(partes).toHaveLength(1);
    expect(PROGRAMA.startsWith(partes[0])).toBe(true);
  });

  it("bloco com defeito sai e o resto da tela fica", () => {
    const v = carregarValidador();
    const ruim = PROGRAMA.replace('b = Text("Segundo dia")', 'b = Inventado("Segundo dia")');
    expect(v.validarPrograma(ruim).ok).toBe(false);
    const salvo = v.aproveitarPrograma!(ruim)!;
    expect(v.validarPrograma(salvo).ok).toBe(true);
    expect(salvo).toContain("root = Col([titulo, a, c])");
    expect(salvo).toContain('com \\"b, c\\" no texto');
    // Quase tudo com defeito: não vale mostrar.
    expect(v.aproveitarPrograma!('root = Col([a, b])\na = X("1")\nb = Y("2")')).toBeNull();
  });

  it("cortada no meio: fica o que chegou inteiro", () => {
    const v = carregarValidador();
    const salvo = v.aproveitarPrograma!(PROGRAMA.slice(0, PROGRAMA.length - 12))!;
    expect(v.validarPrograma(salvo).ok).toBe(true);
    expect(salvo).toContain("Segundo dia");
    expect(salvo).not.toContain("Terceiro");
  });

  it("o Gemini em pedaços junta o texto, mesmo com a linha partida no meio", async () => {
    zerarListaGemini();
    const linha = (t: string) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\r\n\r\n`;
    const tudo = new TextEncoder().encode(linha("root = ação\n") + linha("a = 1"));
    const busca = vi.fn(async (url: string) => {
      if (!/streamGenerateContent/.test(url)) return new Response(JSON.stringify({ models: [{ name: "models/gemini-3.6-flash", supportedGenerationMethods: ["generateContent"] }] }));
      return new Response(new ReadableStream({ start(c) { c.enqueue(tudo.slice(0, 71)); c.enqueue(tudo.slice(71)); c.close(); } }));
    });
    const vistos: string[] = [];
    const r = await gerarGemini({ mensagens: [{ papel: "user", texto: "x" }], aoPedaco: (t) => vistos.push(t) }, busca as never, "chave");
    expect(r?.texto).toBe("root = ação\na = 1");
    expect(vistos.at(-1)).toBe("root = ação\na = 1");
    zerarListaGemini();
  });
});
