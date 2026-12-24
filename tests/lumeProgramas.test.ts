import { describe, expect, it } from "vitest";
import { abrirPrograma, ehDoPrograma, ehNavegador, programaCitado, type JanelaAberta } from "../src/services/lume/programas";
import type { Maos } from "../src/services/lume/tipos";

const programas = [{ nome: "Calculadora", appId: "calc!App" }, { nome: "Bloco de notas", appId: "note!App" }, { nome: "Google Chrome", appId: "Chrome" }, { nome: "GitHub Desktop", appId: "gh", exe: "GitHubDesktop" }];
const j = (h: number, titulo: string, processo = "ApplicationFrameHost", frente = false): JanelaAberta => ({ h, titulo, processo, frente });
function mundo(antes: JanelaAberta[], depois: JanelaAberta[] = antes) {
  let aberto = false; const ordens: string[] = [];
  const maos = { pedir: async (c: string, d: Record<string, unknown> = {}) => { ordens.push(c + (d.h ?? "")); return c === "janelas" ? { janelas: aberto ? depois : antes } : {}; } } as unknown as Maos;
  return { ordens, abrir: (nome: string) => abrirPrograma({ nome, programas, maos, pid: 1, prazo: 300, sinal: new AbortController().signal, lancar: async (id) => { ordens.push(`lancar ${id}`); aberto = true; }, esperar: (ms) => new Promise((ok) => setTimeout(ok, Math.min(ms, 20))) }) };
}

describe("abrir um programa e conferir", () => {
  it("já aberto: traz para a frente, sem abrir outro", async () => {
    const m = mundo([j(1, "elysium", "claude", true), j(7, "Calculadora")]);
    expect((await m.abrir("a calculadora"))!.fim).toBe("Abri Calculadora."); expect(m.ordens).toContain("trazer7"); expect(m.ordens.join()).not.toContain("lancar");
  });
  it("fechado: abre e só diz que abriu quando a janela aparece", async () => {
    const m = mundo([], [j(3, "Sem título - Bloco de notas", "Notepad", true)]);
    expect((await m.abrir("notepad"))!.fim).toBe("Abri Bloco de notas."); expect(m.ordens).toContain("lancar note!App");
    expect((await mundo([]).abrir("calculadora"))!.fim).toContain("ainda não apareceu");
  });
  it("não existe: null, para tentar o site", async () => { expect(await mundo([]).abrir("photoshop")).toBeNull(); });
  it("o programa citado vai para a frente antes de escrever", () => {
    const n = ["Bloco de notas", "Spotify", "Discord", "ChatGPT", "Google Chrome"];
    expect(programaCitado("escreve o resultado nas notas", n)).toBe("Bloco de notas"); expect(programaCitado("escreve oi no Bloco de Notas embaixo", n)).toBe("Bloco de notas");
    expect(programaCitado("manda oi no discord pra Ana", n)).toBe("Discord");
    for (const t of ["entra na parte do chat", "clica no discord", "escreve oi no campo de nome", "muda a cor da página"]) expect(programaCitado(t, n), t).toBeNull();
  });
  it("aba do navegador com o mesmo nome não é o programa", () => {
    expect(ehDoPrograma(programas[3], j(1, "GitHub Desktop - Google Chrome", "chrome"))).toBe(false);
    expect(ehDoPrograma(programas[2], j(1, "GitHub - Google Chrome", "chrome"))).toBe(true);
    expect(ehDoPrograma(programas[3], j(1, "GitHub Desktop", "GitHubDesktop"))).toBe(true);
    expect(ehNavegador("o navegador")).toBe(true); expect(ehNavegador("navegador de arquivos")).toBe(false);
  });
});
