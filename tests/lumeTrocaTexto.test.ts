import { describe, expect, it } from "vitest";
import { botaoQueFalta, fazFaltaAoLigar, jaConfirmou, jaViuLa, semCopiar, mesmoDado, nomesProcurados, temNome } from "../src/services/lume/insistir";
import { lerPassos } from "../src/services/lume/regras";
import type { Elemento } from "../src/services/lume/tipos";
import { dividir } from "../src/services/lume/partes";

const campo = (id: number, nome: string, valor: string, foco = false): Elemento => ({ id, tipo: "Edit", nome, valor, estado: "", foco, x: 50, y: id * 40, l: 0, t: id * 40, w: 100, h: 20 }) as Elemento;
const ordem = (els: Elemento[], ...passos: unknown[]) => lerPassos({ vejo: "", passos }, els).passos.map((p) => p.tecla ?? (p.acao === "clicar" ? `vai ${p.alvo}` : p.acao));
describe("Lume: trocar o texto de um campo", () => {
  const els = [campo(1, "Nome", "Beto", true), campo(2, "Data", "5/3/2027")];
  const tudo = { acao: "tecla", tecla: "ctrl+a", fala: "a" }, nova = { acao: "escrever", id: 2, texto: "05/03/2027", fala: "b" };
  it("seleciona tudo só depois de estar no campo", () => {
    expect(ordem(els, tudo, nova)).toEqual(["vai Data", "ctrl+a", "escrever"]);
    expect(ordem(els, { acao: "clicar", id: 2, fala: "x" }, tudo, nova)).toEqual(["vai Data", "ctrl+a", "escrever"]);
    // A data já está certa: reescrever é perder a vez do "Salvar".
    expect(ordem([els[0], campo(2, "Data", "05/03/2027"), { ...campo(3, "Salvar", ""), tipo: "Button" }], tudo, nova, { acao: "clicar", id: 3, fala: "c" })).toEqual(["vai Salvar"]);
    expect(ordem([{ ...els[0], foco: false }, { ...els[1], foco: true }], tudo, nova)).toEqual(["ctrl+a", "escrever"]);
  });
  it("o mesmo dado noutro formato entra no lugar; texto que continua, não", () => {
    expect(mesmoDado("5/3/2027", "05/03/2027", [])).toBe(true);
    expect(mesmoDado("5/3/202705/03/2027", "05/03/2027", ["5/3/2027", "05/03/2027"])).toBe(true);
    expect(mesmoDado("5/3/2027", "6/3/2027", ["5/3/2027"])).toBe(false);
    expect(mesmoDado("Lista: pão", "leite", ["pão"])).toBe(false);
    expect(mesmoDado("05/03/2027", "05/03/2027", [])).toBe(false); expect(mesmoDado("", "oi", [])).toBe(false);
  });
});

describe("Lume: foto leve", () => {
  it("só quando a lista da página já conta a tela", async () => {
    const { listaBasta } = await import("../src/services/lume/cerebroAoVivo");
    const l = (n: number) => Array.from({ length: n }, (_, i) => `${i}|Button|B${i}`).join("\n");
    expect(listaBasta(`Controles:\n${l(8)}`)).toBe(true); expect(listaBasta(`Controles:\n${l(3)}`)).toBe(false);
    expect(listaBasta(`Controles do PRÓPRIO NAVEGADOR:\n${l(9)}\n\nControles da PÁGINA aberta:\n${l(1)}`)).toBe(false);
    expect(listaBasta("Controles:\n(nenhum lido, use a foto)")).toBe(false);
  });
});

describe("Lume: rolar sabendo o que procura", () => {
  it("tira o nome da fala ou do pedido, menos o que já está na tela", () => {
    expect(nomesProcurados("Rolando a lista para encontrar a Zilda.", "abre o contato da zilda", ["Ana", "Bruno"])).toEqual(["zilda"]);
    expect(nomesProcurados("Rolando", "abre a conversa da Ana Clara", ["Mariana", "Ana"])).toEqual(["ana clara"]);
    expect(nomesProcurados("Rolando a lista", "abre o contato da Zilda", ["Zilda Souza"])).toEqual([]);
    expect(nomesProcurados("Rolando para ver mais", "rola a tela", [])).toEqual([]);
    expect(temNome("mariana | ana paula", "ana")).toBe(true); expect(temNome("mariana", "ana")).toBe(false);
  });
  it("no jogo, escrever na busca clica nela antes", () => {
    const r = lerPassos({ vejo: "", passos: [{ acao: "escrever", texto: "Thor", alvo: "campo BUSCAR... no alto", fala: "x" }] }, [], () => false);
    expect(r.passos.map((p) => p.acao)).toEqual(["clicar", "escrever"]); expect(r.passos[0].procurar).toBe("campo BUSCAR... no alto");
    expect(lerPassos({ vejo: "", passos: [{ acao: "escrever", texto: "oi", alvo: "chat do time", fala: "x" }] }, [], () => false).passos).toHaveLength(1);
  });
});

describe("Lume: várias chaves de uma vez", () => {
  const caixa = (id: number, nome: string, estado = "marcado"): Elemento => ({ ...campo(id, nome, ""), tipo: "CheckBox", estado }) as Elemento;
  const botao = { ...campo(9, "Avançado", ""), tipo: "Button" } as Elemento, els = [caixa(1, "Som"), caixa(2, "Vibração"), caixa(3, "Luz", "desativado"), botao], clica = (id: number) => ({ acao: "clicar", id, fala: "x" });
  it("duas chaves saem juntas; botão que muda a tela espera a foto nova", () => {
    expect(ordem(els, clica(1), clica(2))).toEqual(["vai Som", "vai Vibração"]);
    expect(ordem(els, clica(1), clica(9))).toEqual(["vai Som"]); expect(ordem(els, clica(9), clica(1))).toEqual(["vai Avançado"]); expect(ordem(els, clica(1), clica(3))).toEqual(["vai Som"]);
  });
});

describe("Lume: não refaz o que já confirmou", () => {
  const foi = ['clicar em "Família" → janela agora é "Família"', 'clicar em "Silenciar" → apareceu "1 semana"', 'clicar em "OK" → janela agora é "WhatsApp"'];
  it("voltou ao começo depois do OK: está feito", () => {
    expect(jaConfirmou("Família", foi, "silencia o grupo da família por uma semana")).toBe("OK");
    expect(jaConfirmou("Trabalho", foi, "silencia o grupo da família")).toBe(""); expect(jaConfirmou("Família", foi, "silencia a família e arquiva a família")).toBe("");
    expect(jaConfirmou("Família", foi.slice(0, 2), "silencia o grupo da família")).toBe(""); expect(jaConfirmou("Família", [...foi.slice(0, 2), 'clicar em "OK" → a tela não mudou'], "silencia o grupo da família")).toBe("");
  });
});

describe("Lume: o que não se desliga ao acelerar o PC", () => {
  it("som e proteção ficam, a não ser que ele diga o nome", () => {
    const t = "Configurações | Inicialização", p = "tira o que abre junto";
    expect(fazFaltaAoLigar("Realtek HD Audio", "marcado", t, p)).toBe(true); expect(fazFaltaAoLigar("Windows Security", "marcado", t, p)).toBe(true);
    expect(fazFaltaAoLigar("Spotify", "marcado", t, p)).toBe(false); expect(fazFaltaAoLigar("Realtek HD Audio", "marcado", t, "tira o realtek da inicialização")).toBe(false);
    expect(fazFaltaAoLigar("Realtek HD Audio", "desmarcado", t, p)).toBe(false); expect(fazFaltaAoLigar("Realtek HD Audio", "marcado", "Som", p)).toBe(false);
  });
  it("parou no meio da lista: diz o que ainda está ligado, menos o que faz falta", () => {
    const c = (nome: string, estado: string) => ({ id: 1, tipo: "CheckBox", nome, valor: "", estado, foco: false, senha: false, x: 0, y: 0, l: 0, t: 0, w: 1, h: 1 });
    const l = [c("Discord", "desmarcado"), c("Steam", "marcado"), c("Realtek HD Audio", "marcado")];
    expect(botaoQueFalta("tira o que abre junto", l, "Discord", new Set(["Discord"]))).toBe("Steam");
    expect(botaoQueFalta("desliga o discord", l, "Discord", new Set(["Discord"]))).toBe("");
  });
});

describe("Lume: levar um texto de um lugar a outro", () => {
  it("ctrl+c logo depois de ir ao campo marca o texto antes", () => {
    const e = { id: 1, tipo: "Edit", nome: "Original", valor: "oi turma", estado: "", foco: false, senha: false, x: 5, y: 5, l: 0, t: 0, w: 9, h: 9 };
    expect(lerPassos({ passos: [{ acao: "clicar", id: 1, fala: "" }, { acao: "tecla", tecla: "ctrl+c", fala: "" }] }, [e]).passos.map((p) => p.tecla ?? p.acao)).toEqual(["clicar", "ctrl+a", "ctrl+c"]);
  });
  it("pegar e colocar na aba é um pedido só; em outro programa, dois", () => {
    expect(dividir("pega o código que está na aba Pedido e coloca na aba Rastreio").partes).toHaveLength(1);
    expect(dividir("copia o texto do campo Original e cola no campo Destino").partes).toHaveLength(1);
    expect(dividir("copia o texto e abre o chrome").partes).toHaveLength(2);
  });
  it("não volta para reler o que já viu, nem cola sem copiar", () => {
    const passos = ['clicar em "Pedido" → texto novo na tela: "Pedido enviado", "Código do pedido: BR4471X". Funcionou: se era só isso, conclua', 'clicar em "Rastreio" → apareceu "Código de rastreio"'], p = "pega o código que está na aba Pedido e coloca na aba Rastreio";
    expect(jaViuLa("Pedido", ["Pedido", "Rastreio"], passos, p)).toContain("BR4471X"); expect(jaViuLa("Ajuda", ["Pedido", "Rastreio"], passos, p)).toBe(""); expect(jaViuLa("Pedido", ["Pedido", "Rastreio"], passos, "abre a aba Pedido")).toBe("");
    expect(semCopiar("ctrl+v", [], "copia o texto e cola no Destino")).toBe(true); expect(semCopiar("ctrl+v", ["apertei ctrl+c"], "copia o texto e cola no Destino")).toBe(false); expect(semCopiar("ctrl+v", [], "cola aqui")).toBe(false);
  });
});
