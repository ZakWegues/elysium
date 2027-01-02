/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import { caminhoDireto, type Caminho } from "../src/services/lume/caminhos";
import { menuNoCelular } from "../src/services/lume/navegador";
import { rodar } from "../src/services/lume/tarefa";

const c = (pedido: string, passos: string[]): Caminho => ({ app: "Rede", pedido, passos, em: 1, vezes: 1 });
describe("Lume: o caminho que já sabe", () => {
  it("só vale sem nome, número, negação nem item de lista", () => {
    const k = c("abre privacidade conta", ["Menu", "Privacidade"]);
    expect(caminhoDireto(k, "abre a privacidade da minha conta, por favor")).toEqual(["Menu", "Privacidade"]);
    for (const q of ["abre a privacidade da conta da Ana", "não abre a privacidade da conta", "abre a privacidade da conta 2", "como tá a privacidade da conta?"]) expect(caminhoDireto(k, q), q).toBeNull();
    expect(caminhoDireto(c("abre conversa", ["Conversas", "(o item certo)"]), "abre a conversa")).toBeNull();
  });
  const telas: Record<string, [string, string][]> = { inicio: [["Menu", "menu"], ["Início", "inicio"]], menu: [["Privacidade", "priv"], ["Sair", "sair"]], priv: [["Conta privada", "ligou"], ["Voltar", "menu"]] };
  function cena(passos: string[], estado = "") {
    let tela = "inicio", x = 0, y = 0; const fila: any[] = [{ acao: "concluir", fala: "Pronto pela IA." }]; let pensou = 0; const clicou: string[] = [];
    const lista = () => (telas[tela] ?? []).map(([nome], i) => ({ id: i + 1, tipo: "Button", nome, estado: nome === "Conta privada" ? estado : "", foco: false, x: 100, y: 50 + i * 60, l: 50, t: 30 + i * 60, w: 100, h: 40 }));
    const maos = { pedir: async (q: string, o: any) => {
      if (q === "janela") return { titulo: tela, processo: "rede", elementos: lista() };
      if (q === "foto") return { jpg: "", w: 10, h: 10, mini: "" };
      if (q === "mover") { x = o.x; y = o.y; }
      if (q === "ponto") return { nome: lista().find((e) => e.y === o.y)?.nome ?? "" };
      if (q === "clicar") { x = o.x ?? x; y = o.y ?? y; const e = lista().find((k) => k.y === y); if (e) { clicou.push(e.nome); tela = telas[tela].find(([n]) => n === e.nome)![1]; } }
      return {};
    } };
    return { clicou, pensou: () => pensou, d: { pedido: "abre a privacidade da conta", conversa: [], maos, sinal: new AbortController().signal, pid: 1, cor: "#fff", ms: 1, avisar() {}, desenhar() {}, atalho: async () => null, ocupado: async () => "", abrir: async () => null, icones: async () => [], caminhoPronto: () => passos,
      pensar: async (_d: any, _s: any, ler: any) => { pensou++; return ler(JSON.stringify({ vejo: "", passos: [fila.shift() ?? { acao: "concluir", fala: "Pronto." }] })); }, localizar: async () => null, lerFoto: async () => null, confirmar: async () => true, perguntar: async () => null, liberarPonto: async () => {}, liberarArea() {}, semEsc: (_t: string, f: any) => f() } as any };
  }
  it("aperta os botões sem chamar a IA", async () => {
    const t = cena(["Menu", "Privacidade"]), r = await rodar(t.d);
    expect(t.clicou).toEqual(["Menu", "Privacidade"]); expect(t.pensou()).toBe(0); expect(r).toEqual({ fim: "feito", texto: "Pronto: Menu, Privacidade." });
  });
  it("no celular o menu do Chrome: abre o app, aceita o nome que o botão tiver, e não confunde com o da página", async () => {
    expect(menuNoCelular("abre o histórico do meu Chrome", "Início")).toEqual(["abrir:Chrome", "Mais opções|Personalizar e controlar o Google Chrome|Mais", "Histórico"]);
    expect(menuNoCelular("entra nas configurações do navegador, por favor", "Chrome")?.at(-1)).toBe("Configurações");
    for (const q of ["abre o histórico", "abre o histórico do YouTube", "abre o menu do cardápio", "abre o histórico do navegador"]) expect(menuNoCelular(q, "Cantina"), q).toBeNull();
    const t = cena(["abrir:Rede", "Opções|Menu", "Privacidade"]), r = await rodar({ ...t.d, abrir: async () => ({ passos: [], fim: "Abri.", feito: "abri o app Rede" }) } as never);
    expect(t.clicou).toEqual(["Menu", "Privacidade"]); expect(t.pensou()).toBe(0); expect(r.texto).toBe("Pronto: Menu, Privacidade.");
  });
  it("o botão sumiu, ou é uma chave já ligada: a IA assume dali", async () => {
    const a = cena(["Menu", "Segurança"]); await rodar(a.d); expect(a.clicou).toEqual(["Menu"]); expect(a.pensou()).toBeGreaterThan(0);
    const b = cena(["Menu", "Privacidade", "Conta privada"], "marcado"); await rodar(b.d); expect(b.clicou).toEqual(["Menu", "Privacidade"]); expect(b.pensou()).toBeGreaterThan(0);
  }, 15000);
});
