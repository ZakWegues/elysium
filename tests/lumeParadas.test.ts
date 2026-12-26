/* eslint-disable @typescript-eslint/no-explicit-any */
// Toda parada conta o que fez, o que faltou e uma frase para falar; pergunta, só quando precisa, e com opções.
import { describe, expect, it } from "vitest";
import { avisosDaMudanca } from "../src/services/lume/aoVivo";
import { gestoDeJanela } from "../src/services/lume/janelas";
import { contarParada, opcoesDaPergunta, paraContinuar, type Feita } from "../src/services/lume/partes";
import { motivoParaConfirmar } from "../src/services/lume/regras";
import { rodar } from "../src/services/lume/tarefa";

const erro = (texto: string) => ({ fim: "erro" as const, texto }), parado = (texto: string) => ({ fim: "parado" as const, texto });

describe("Lume: quando não dá", () => {
  it("erro e recusa também contam até onde foi, o que faltou e como seguir", () => {
    expect(contarParada(erro("Tentei de alguns jeitos e a tela não mudou, então parei."), "muda minha foto no Discord", ["Abrindo o Discord", "Clicando em Perfil"]).texto)
      .toBe('Tentei de alguns jeitos e a tela não mudou, então parei. Cheguei até aqui: abri o Discord e cliquei em Perfil. Faltou: muda minha foto no Discord. Diga "continua" que eu sigo daí.');
    expect(contarParada(erro("Groq está no limite de uso agora."), "escreve um poema", []).texto).toBe('Groq está no limite de uso agora. Faltou: escreve um poema. Diga "tenta de novo" que eu recomeço.');
    expect(contarParada(parado("Certo, não fiz isso."), "apaga o rascunho", []).texto).toBe('Certo, não fiz isso. Faltou: apaga o rascunho. Se mudar de ideia, diga "tenta de novo".');
  });
  it("mexeu no mouse ou na tela: diz até onde foi e manda dizer continua uma vez só", () => {
    const t = contarParada(parado("Você mexeu no mouse, então parei."), "cria uma apresentação", ["Abrindo o PowerPoint"]).texto;
    expect(t).toBe('Você mexeu no mouse, então parei. Cheguei até aqui: abri o PowerPoint. Faltou: cria uma apresentação. Diga "continua" que eu sigo daí.');
  });
  it("não repete o que o texto já conta, nem mexe no que já traz saída ou deu certo", () => {
    expect(contarParada(parado("Certo, não fiz isso. Abri o Paint. Faltou: apaga o desenho."), "x", ["Abrindo o Paint"]).texto).toBe('Certo, não fiz isso. Abri o Paint. Faltou: apaga o desenho. Se mudar de ideia, diga "continua".');
    const ja = erro('Não achei "Foo" neste computador. Diga o nome como aparece no menu Iniciar.'); expect(contarParada(ja, "abre o foo", [])).toBe(ja);
    const bom = { fim: "feito" as const, texto: "Abri o Paint." }; expect(contarParada(bom, "abre o paint", [])).toBe(bom);
  });
  it("uma parte falhou no meio de várias: ensina a pedir só ela", () => {
    expect(contarParada({ fim: "feito", texto: "Abri o Paint. Não deu: clica em Foo (Não achei)." }, "x", []).texto).toBe('Abri o Paint. Não deu: clica em Foo (Não achei). Diga "continua" que eu tento de novo o que faltou.');
  });
  it("\"continua\" refaz só o que falhou e o que não chegou a começar", () => {
    const f = (parte: string, fim: "feito" | "erro"): Feita => ({ parte, r: { fim, texto: "ok" } }), a = f("a", "feito"), c = f("c", "feito");
    expect(paraContinuar(["a", "b", "c", "d"], [a, f("b", "erro"), c])).toEqual({ fila: ["a", "c", "b", "d"], feitas: [a, c] });
    expect(paraContinuar(["a", "b"], [a])).toEqual({ fila: ["a", "b"], feitas: [a] });
  });
});

function cena(passos: any[], o: any = {}) {
  const perguntou: string[] = [], fila = [...passos];
  const maos = { pedir: async (c: string) => ({ janela: { titulo: "t", processo: "p", bloqueada: o.bloqueada, elementos: [] }, foto: { jpg: "", w: 10, h: 10 }, ponto: { nome: "" }, focado: {} } as any)[c] ?? {} };
  return { perguntou, d: { pedido: "arruma isso pra mim", conversa: [], maos, sinal: new AbortController().signal, pid: 1, cor: "#fff", ms: 1, avisar() {}, desenhar() {}, atalho: async () => null, ocupado: async () => "", abrir: async () => null, icones: async () => [],
    pensar: async (_d: any, _s: any, ler: any) => ler(fila.shift() ?? { acao: "concluir", fala: "Pronto." }), confirmar: async () => true, perguntar: async (t: string) => { perguntou.push(t); return "tanto faz"; }, liberarPonto: async () => {}, semEsc: (_t: string, f: any) => f() } as any };
}
it("pergunta sem texto vira uma pergunta sobre o pedido, e não \"preciso de mais detalhes\"", async () => {
  const { d, perguntou } = cena([{ acao: "perguntar", fala: "" }]); await rodar(d);
  expect(perguntou).toEqual(['Não entendi bem "arruma isso pra mim". O que você quer que eu faça, e em qual programa?']);
});
it("perguntou demais: para dizendo a dúvida e como pedir", async () => {
  const { d } = cena(Array(5).fill({ acao: "perguntar", fala: "Qual cor?" }));
  expect((await rodar(d)).texto).toBe('Parei porque ainda fiquei com uma dúvida: Qual cor? Peça de novo já com essa resposta, ou diga "continua".');
});
it("programa bloqueado: diz como liberar", async () => {
  const { d } = cena([], { bloqueada: true }); const t = (await rodar(d)).texto;
  expect(t).toContain("bloqueados"); expect(t).toContain('diga "continua"');
});

describe("Lume: pergunta só quando precisa", () => {
  const enter = { acao: "tecla", tecla: "enter", fala: "", arriscado: false } as Parameters<typeof motivoParaConfirmar>[0];
  const campo = (nome: string, pedido: string, processo = "chrome") => motivoParaConfirmar(enter, { escreveu: true, focado: { nome, processo }, pedido });
  it("pesquisar em campo de nome diferente não envia nada a ninguém", () => {
    expect(campo("O que você quer ouvir?", "pesquisa jazz no spotify")).toBe(""); expect(campo("Títulos, pessoas e gêneros", "procura Matrix na Netflix")).toBe("");
  });
  it("mas conversa, comentário e campo sem nome continuam pedindo o ok", () => {
    for (const [n, p] of [["Mensagem", "pesquisa o preço e manda pra Ana"], ["Conversar com Ana", "procura a Ana e manda oi"], ["Adicione um comentário", "procura o vídeo"], ["Mensagem para o ChatGPT", "pesquisa gatos"], ["", "pesquisa gatos"], ["Escreva algo", "escreve oi"], ["Digite aqui", "procura a Ana no zap"]]) expect(campo(n, p), n).toContain("pode enviar");
  });
  it("shift+enter só pula linha; ctrl+enter ainda pergunta", () => {
    expect(motivoParaConfirmar({ ...enter, tecla: "shift+enter" }, { focado: { nome: "Mensagem", processo: "Discord" } })).toBe("");
    expect(motivoParaConfirmar({ ...enter, tecla: "ctrl+enter" }, { focado: { nome: "Mensagem", processo: "chrome" } })).toContain("enviar");
    expect(motivoParaConfirmar({ ...enter, tecla: "shift+enter" }, { focado: { nome: "", processo: "WindowsTerminal" } })).toContain("terminal");
  });
  it("Delete dentro de um campo de texto volta com Ctrl+Z; fora dele, pergunta", () => {
    const del = { ...enter, tecla: "delete" };
    expect(motivoParaConfirmar(del, { focado: { nome: "Nome", tipo: "Edit", processo: "chrome" } })).toBe("");
    for (const f of [{ nome: "Foto.png", tipo: "ListItem", processo: "explorer" }, { nome: "Caixa de entrada", tipo: "Document", processo: "chrome" }, null]) expect(motivoParaConfirmar(del, { focado: f as any })).toBe("Apertar delete");
  });
  it("\"fecha todas as janelas do Chrome\" já disse todas", () => {
    expect(gestoDeJanela("fecha todas as janelas do chrome")).toEqual({ op: "fechar", alvo: "chrome", todas: true });
    expect(gestoDeJanela("fecha o chrome")).toEqual({ op: "fechar", alvo: "chrome" }); expect(gestoDeJanela("fecha todas as janelas")).toEqual({ op: "fechar_tudo" });
  });
});

describe("Lume: a pergunta vem com opções", () => {
  it("tira as escolhas do próprio texto; sim ou não também vira botão; pergunta aberta fica sem", () => {
    expect(opcoesDaPergunta("Você quer salvar em PDF ou Word?")).toEqual(["PDF", "Word"]);
    expect(opcoesDaPergunta("Qual delas?\n1. Família\n2. Trabalho")).toEqual(["Família", "Trabalho"]);
    expect(opcoesDaPergunta("Qual delas eu abro: Família, Trabalho ou Escola?")).toEqual(["Família", "Trabalho", "Escola"]);
    expect(opcoesDaPergunta("Achei duas contas: Ana Silva e Ana Souza. Qual delas?")).toEqual(["Ana Silva", "Ana Souza"]);
    expect(opcoesDaPergunta("Posso usar o navegador?")).toEqual(["Sim", "Não"]);
    expect(opcoesDaPergunta("Qual é o nome da pasta?")).toBeUndefined(); expect(opcoesDaPergunta("Repetindo \"Nota\", o botão sumiu. O que eu faço?")).toBeUndefined();
  });
  it("no ao vivo, a voz recebe as opções junto", () => {
    const base = { trabalhando: true, pedido: "x", agora: "", passos: [], pergunta: "", confirma: "", fim: null };
    expect(avisosDaMudanca(base, { ...base, pergunta: "Fechar qual?", opcoes: ["Paint", "Discord"] })[0]).toContain("Fechar qual? Opções: Paint, Discord");
  });
});
