import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it, vi } from "vitest";
// @ts-expect-error módulo da bancada, sem tipos
import { avaliar, conferirCasos, exemplosRepetidos, lerEsperado } from "../scripts/bench-agente-regras.mjs";

vi.mock("../src/main/config", async (original) => ({ ...(await original<object>()), getGeminiKey: () => "", getApiKey: () => "" }));
const { definicoesDeFerramentas } = await import("../src/services/ferramentas");
const { LEITURA } = await import("../src/services/agente");
const { nomesDoPedido } = await import("../src/services/ferramentasDoPedido");
const { fastRoute } = await import("../src/services/fastRoute");

type Caso = { texto: string; esperado: "CHAT" | string[]; leituras?: string[]; anterior?: string; cenario?: Record<string, string> };
const casos = JSON.parse(fs.readFileSync(path.join(__dirname, "../scripts/bench-agente-casos.json"), "utf8")).casos as Caso[];
const defs = definicoesDeFerramentas();
const itens = (c: Caso) => [...(c.esperado === "CHAT" ? [] : c.esperado), ...(c.leituras ?? [])].map((i) => lerEsperado(i) as { opcional: boolean; nomes: string[]; args: Record<string, string[]> });

describe("os 150 pedidos contra a lista real de ferramentas", () => {
  it("ferramenta, parâmetro e opção existem", () => {
    expect(casos.length).toBeGreaterThanOrEqual(150);
    expect(conferirCasos(casos, defs, LEITURA)).toEqual([]);
  });

  it("toda ferramenta tem pelo menos um pedido", () => {
    const usadas = new Set(casos.flatMap(itens).flatMap((i) => i.nomes));
    expect(defs.map((d) => d.name).filter((n) => !usadas.has(n))).toEqual([]);
  });

  it("a ferramenta certa é oferecida ao modelo (ou o atalho resolve antes)", () => {
    const faltou = casos.filter((c) => { try { return !fastRoute(c.texto)?.length; } catch { return true; } })
      .flatMap((c) => { const o = nomesDoPedido(c.texto, c.anterior ?? ""); return itens(c).filter((i) => !i.opcional && !i.nomes.some((n) => o.has(n))).map((i) => `${c.texto} → ${i.nomes.join("|")}`); });
    expect(faltou).toEqual([]);
  });

  it("o atalho, quando resolve, faz o que o caso espera", () => {
    const rota = (t: string) => { const a = fastRoute(t)?.[0] as Record<string, unknown> | undefined; return a && Object.fromEntries(Object.entries(a).filter(([k]) => ["action", "modo", "layout", "programa", "texto"].includes(k))); };
    expect(rota("anota aí: comprar pão, ligar pro dentista sexta e prova de física dia 20")).toEqual({ action: "brain_dump", texto: "comprar pão, ligar pro dentista sexta e prova de física dia 20" });
    expect(rota("anota aí: a senha do wifi é azul, verde e rosa")).toEqual({ action: "list_add" });
    expect(rota("salva esse layout de janelas como estudo")).toEqual({ action: "windows_layout", modo: "salvar_layout", layout: "estudo" });
    expect(rota("joga a janela do spotify pro outro monitor")).toEqual({ action: "windows_layout", modo: "outro_monitor", programa: "spotify" });
  });

  it("nenhuma frase de exemplo serve a duas ferramentas", () => {
    expect(exemplosRepetidos(defs)).toEqual([]);
  });

  it("descrição que manda para outra ferramenta cita uma que existe", () => {
    const nomes = new Set(defs.map((d) => d.name));
    const citadas = defs.flatMap((d) => [...d.description.matchAll(/\b[a-z]+(?:_[a-z]+)+\b/g)].map((m) => m[0]).filter((n) => !nomes.has(n) && !(n in ((d.parameters as { properties: object }).properties ?? {}))).map((n) => `${d.name} → ${n}`));
    expect(citadas.filter((x) => !/→ (lado_a_lado|outro_monitor|search_query)$/.test(x))).toEqual([]);
  });
});

describe("a correção", () => {
  const nota = (c: Partial<Caso>, chamadas: { name: string; args?: object }[], texto = "") => avaliar({ texto: "x", esperado: [], ...c }, { chamadas, texto }, LEITURA) as string[];

  it("a resposta certa de cada caso passa, e com a ferramenta trocada não passa", () => {
    const valor = (d: { parameters: unknown }, k: string, v: string[]) => { const p = (d.parameters as { properties: Record<string, { type?: string }> }).properties[k]; return p.type === "integer" || p.type === "number" ? Number(v[0] ?? 1) : p.type === "boolean" ? (v[0] ?? "true") === "true" : p.type === "array" ? [v[0] ?? "x"] : v[0] ?? "x"; };
    for (const c of casos) {
      const certas = itens(c).filter((i) => !i.opcional).map((i) => { const d = defs.find((x) => x.name === i.nomes[0])!; return { name: d.name, args: Object.fromEntries(Object.entries(i.args).map(([k, v]) => [k, valor(d, k, v)])) }; });
      expect(nota(c, certas, c.esperado === "CHAT" ? "CHAT" : "ok"), c.texto).toEqual([]);
      if (c.esperado === "CHAT" || certas.length) expect(nota(c, [{ name: "energia", args: { operacao: "restart" } }], ""), c.texto).not.toEqual([]);
    }
  });

  it("parâmetro errado, ação a mais, conversa que agiu e leitura que faltou são erro", () => {
    expect(nota({ esperado: ["volume(nivel=40)"] }, [{ name: "volume", args: { nivel: "20" } }])).toHaveLength(2);
    expect(nota({ esperado: ["volume(nivel=40)"] }, [{ name: "volume", args: { nivel: 40 } }, { name: "energia", args: {} }])).toEqual([expect.stringMatching(/^sobrou energia/)]);
    expect(nota({ esperado: "CHAT" }, [{ name: "abrir_programa", args: {} }], "abri")).toContain("agiu numa conversa");
    expect(nota({ leituras: ["agenda(quando=amanha)"] }, [{ name: "agenda", args: { quando: "hoje" } }], "nada")).toEqual(["não olhou agenda(quando=amanha)"]);
    expect(nota({ esperado: ["criar_lembrete(texto=banco, quando)"] }, [{ name: "criar_lembrete", args: { texto: "ligar pro BANCO" } }])).toHaveLength(2);
  });

  it("caso com nome, parâmetro ou opção que não existe é apontado", () => {
    const ruins = [["abrir_tudo"], ["volume(altura=3)"], ["janela(operacao=girar)"], ["clima"], ["criar_timer(minutos=meia)"]].map((esperado, i) => ({ texto: `t${i}`, esperado }));
    expect(conferirCasos(ruins, defs, LEITURA)).toHaveLength(5);
  });
});
