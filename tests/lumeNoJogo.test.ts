import { describe, expect, it } from "vitest";
import { rodar } from "../src/services/lume/tarefa";
import { dicaNoJogo, ehJogoAberto, gastaNoJogo, pedeOutraCoisa, type JanelaCheia } from "../src/services/lume/jogoAberto";

const fort: JanelaCheia = { cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite  ", preso: false };
const nomes = ["Fortnite", "Spotify", "WhatsApp", "Calculadora", "Discord", "Google Chrome"];

describe("Lume com um jogo em tela cheia", () => {
  it("jogo é jogo; navegador, vídeo e janela comum não", () => {
    expect(ehJogoAberto(fort)).toBe(true);
    for (const processo of ["chrome", "vlc", "explorer", "ELYSIUM", ""]) expect(ehJogoAberto({ ...fort, processo })).toBe(false);
    expect(ehJogoAberto({ ...fort, cobre: false })).toBe(false);
    expect(ehJogoAberto(null)).toBe(false);
  });
  it("pedido sobre o jogo fica no jogo", () => {
    for (const p of ["Entra no vestuário e equipa a skin do Thor.", "No jogo aberto, clica no vestiário e equipa a skin do Thor.", "no fortnite, abre a loja", "abre o fortnite e vai no vestiário", "muda pra dupla", "clica em jogar", "abre a loja", "troca meu gesto", "aperta em voltar", "o que está escrito aqui?", "abre o passe"])
      expect(pedeOutraCoisa(p, fort, nomes), p).toBe(false);
  });
  it("pedido de outro programa tira o jogo da frente, então pergunta", () => {
    for (const p of ["abre o Spotify", "abre o YouTube", "abre a calculadora", "minimiza o fortnite", "fecha tudo", "pesquisa no google receita de bolo", "abre a pasta downloads", "manda oi no WhatsApp"])
      expect(pedeOutraCoisa(p, fort, nomes), p).toBe(true);
  });
  it("partida em andamento não se toca, e moeda do jogo passa por ele", () => {
    expect(dicaNoJogo(fort)).toMatch(/partida em andamento/);
    expect(dicaNoJogo({ ...fort, preso: true })).toMatch(/escondeu o cursor/);
    expect(dicaNoJogo({ ...fort, processo: "RocketLeague", titulo: "Rocket League" })).not.toMatch(/Fortnite/);
    expect(gastaNoJogo("botão Comprar, amarelo")).toMatch(/gastar moeda/);
    expect(gastaNoJogo("1.500 V-Bucks")).not.toBe("");
    expect(gastaNoJogo("aba Vestiário")).toBe("");
  });
});

describe("o ciclo dentro do jogo", () => {
  const cena = (passos: object[]) => {
    const pedidos: string[] = [], vistos: string[][] = [], fila = [...passos]; let n = 0;
    const maos = { pedir: async (cmd: string) => { pedidos.push(cmd); return ({ janela: { titulo: "Fortnite", processo: "FortniteClient", elementos: [] }, foto: { jpg: "", w: 1000, h: 1000, mini: Buffer.alloc(90, n++ * 40).toString("base64") }, ponto: { nome: "" }, focado: { tipo: "Document", nome: "", processo: "FortniteClient" } } as Record<string, unknown>)[cmd] ?? {}; } };
    const d = { pedido: "equipa a skin do Thor", conversa: [], maos, sinal: new AbortController().signal, pid: 1, cor: "#fff", ms: 1, cena: true, contexto: dicaNoJogo(fort), perigo: (p: { alvo?: string }) => gastaNoJogo(p.alvo ?? ""), avisar() {}, desenhar() {}, atalho: async () => null, ocupado: async () => "", abrir: async () => null, icones: async () => [],
      pensar: async (q: { passos: string[] }, _s: unknown, ler: (t: unknown) => unknown) => { vistos.push([...q.passos]); return ler(JSON.stringify(fila.shift() ?? { acao: "concluir", fala: "Pronto." })); }, localizar: async () => ({ x: 500, y: 500 }), confirmar: async () => false, perguntar: async () => null, liberarPonto: async () => {}, semEsc: (_t: string, f: () => unknown) => f() };
    return { pedidos, vistos, d: d as unknown as Parameters<typeof rodar>[0] };
  };
  it("cenário que se mexe não conta como prova; escreve na busca do jogo", async () => {
    const { pedidos, vistos, d } = cena([{ acao: "clicar", id: null, alvo: "aba VESTIÁRIO" }, { acao: "escrever", texto: "Thor" }]);
    expect((await rodar(d)).fim).toBe("feito");
    expect(vistos[1].at(-1)).toMatch(/confira na foto/); expect(vistos[1].join()).not.toMatch(/Funcionou/);
    expect(pedidos).toContain("escrever");
  });
  it("não insiste para sempre no mesmo lugar", async () => {
    const { pedidos, d } = cena(Array(40).fill({ acao: "clicar", id: null, alvo: "aba VESTIÁRIO" })); await rodar(d);
    expect(pedidos.filter((c) => c === "clicar").length).toBeLessThanOrEqual(4);
  });
  it("comprar com moeda do jogo só com o sim dele", async () => {
    const { pedidos, d } = cena([{ acao: "clicar", id: null, alvo: "botão Comprar 1.500 V-Bucks" }]); d.pedido = "compra a skin Galáxia";
    expect((await rodar(d)).fim).toBe("parado"); expect(pedidos).not.toContain("clicar");
  });
});
