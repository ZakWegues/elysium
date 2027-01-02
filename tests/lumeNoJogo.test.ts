import { describe, expect, it } from "vitest";
import { rodar } from "../src/services/lume/tarefa";
import { ehDaEly, ehTarefaDoLume } from "../src/services/lume/ponte";
import { semPromessa } from "../src/services/lume/regras";
import { botaoDeConfirmar, depoisNaCena, dicaNoJogo, ehJogoAberto, gastaNoJogo, mandouTirar, faltaConfirmar, pedeOutraCoisa, resultadoDaBusca, semConfirmar, type JanelaCheia } from "../src/services/lume/jogoAberto";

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
    for (const p of ["Entra no vestuário e equipa a skin do Thor.", "No jogo aberto, clica no vestiário e equipa a skin do Thor.", "no fortnite, abre a loja", "abre o fortnite e vai no vestiário", "muda pra dupla", "clica em jogar", "abre a loja", "troca meu gesto", "abre as configurações do jogo", "abre as configurações", "fecha o aviso", "fecha a loja", "desce", "abre as configurações de som", "muda o modo pra zero construção", "diminui a música do jogo", "aperta em voltar", "o que está escrito aqui?", "abre o passe"])
      expect(pedeOutraCoisa(p, fort, nomes), p).toBe(false);
  });
  it("pedido de outro programa tira o jogo da frente, então pergunta", () => {
    for (const p of ["abre o Spotify", "abre o YouTube", "abre a calculadora", "minimiza o fortnite", "fecha tudo", "pesquisa no google receita de bolo", "abre a pasta downloads", "manda oi no WhatsApp", "pesquisa no youtube como pegar a skin do Thor", "sai do jogo e abre o Discord", "minimiza o jogo", "abre as configurações do windows", "abre as configurações de bluetooth"])
      expect(pedeOutraCoisa(p, fort, nomes), p).toBe(true);
  });
  it("mandou minimizar ou fechar o próprio jogo: não pergunta de novo", () => {
    for (const p of ["minimiza o jogo", "minimiza", "fecha o fortnite", "fecha o jogo"]) expect(mandouTirar(p, fort), p).toBe(true);
    for (const p of ["abre o Spotify", "fecha tudo", "fecha o Discord", "fecha essa janela"]) expect(mandouTirar(p, fort), p).toBe(false);
  });
  it("som do jogo é no menu dele; o do PC continua com a Ely", () => {
    for (const p of ["diminui o volume da música do jogo", "tira a legenda do jogo", "aumenta o som do jogo"]) { expect(ehDaEly(p), p).toBe(false); expect(ehTarefaDoLume(p), p).toBe(true); }
    for (const p of ["diminui o volume", "toca a música do jogo", "me lembra do jogo de amanhã"]) expect(ehDaEly(p), p).toBe(true);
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
    d.pedido = "procura a skin do Thor";
    expect((await rodar(d)).fim).toBe("feito");
    expect(vistos[1].at(-1)).toMatch(/confira na foto/); expect(vistos[1].join()).not.toMatch(/Funcionou/);
    expect(pedidos).toContain("escrever");
  });
  it("buscou e ia clicar no mesmo quadro de novo: vai no resultado da busca", async () => {
    const traje = { acao: "clicar", id: null, alvo: "botão 'TRAJE: Recruta'" }, miras: string[] = [];
    const { d } = cena([traje, { acao: "clicar", id: null, alvo: "botão BUSCAR" }, { acao: "escrever", texto: "Thor" }, traje, traje]);
    (d as unknown as { localizar: (q: string) => Promise<unknown> }).localizar = async (q) => { miras.push(q); return { x: 500, y: 100 * miras.length }; };
    await rodar(d);
    expect(miras[2]).toMatch(/quadro escrito "Thor"/); expect(miras[3]).toBe(traje.alvo);
    expect(resultadoDaBusca("botão EQUIPAR", ['clicar em "botão BUSCAR" → a busca está pronta, mesmo', 'escrevi "Thor" → escrito. NÃO'])).toBe("");
  });
  it("logo depois de escrever, qualquer clique que não seja o achado vai para o resultado", () => {
    const p = ['clicar em "botão TRAJE" → confira', 'clicar em "botão BUSCAR" → a busca está pronta, mesmo', 'escrevi "Thor" → escrito. NÃO'];
    expect(resultadoDaBusca("botão TRAJE na lista lateral", p)).toMatch(/quadro escrito "Thor"/);
    const direto = ['clicar em "bloco TRAJE" → confira na foto se funcionou', 'escrevi "Thor" → escrito. NÃO'];
    expect(resultadoDaBusca("primeiro bloco da grade, onde está escrito Recruta", direto, "entra no vestiário e equipa a skin do Thor")).toMatch(/quadro escrito "Thor"/);
    expect(resultadoDaBusca("botão ENVIAR", direto, "manda Thor no chat")).toBe("");
    expect(resultadoDaBusca("quadro azul 'THOR'", p)).toBe("");
    expect(resultadoDaBusca("botão TRAJE na lista lateral", [...p, 'não achei "o quadro escrito "Thor" na lista de resultados, não o campo de busca" na foto'])).toBe("");
  });
  it("não diz que equipou sem ter clicado em Equipar", async () => {
    const pronto = { acao: "concluir", fala: "Skin do Thor já está equipada." }, clica = (alvo: string) => ({ acao: "clicar", id: null, alvo });
    const a = cena([clica("aba VESTIÁRIO"), pronto, pronto]), fim = await rodar(a.d);
    expect(fim.fim).toBe("erro"); expect(fim.texto).toMatch(/não garanto/); expect(a.vistos[2].at(-1)).toMatch(/EQUIPAR/);
    const b = cena([clica("quadro do Thor"), pronto, clica("botão EQUIPAR"), pronto]);
    expect((await rodar(b.d)).fim).toBe("feito");
    // Já estava equipada quando ele olhou, ou o item não existe: não insiste.
    expect((await rodar(cena([pronto]).d)).fim).toBe("feito");
    expect((await rodar(cena([clica("aba VESTIÁRIO"), { acao: "concluir", fala: "Você não tem a skin do Thor." }]).d)).texto).toMatch(/não tem/);
    expect(semConfirmar(['clicar em "aba LOJA" → confira'], "abre a loja")).toBe(false);
  });
  it("plano repetido do começo: pula o que já foi clicado e chega no botão de equipar", async () => {
    const c = (alvo: string) => ({ acao: "clicar", id: null, alvo }), miras: string[] = [], plano = { passos: [c("botão TRAJE"), c("item Thor"), c("botão EQUIPAR")] };
    const { d } = cena([c("botão TRAJE"), c("botão TRAJE"), plano, plano, plano]);
    (d as unknown as { localizar: (q: string) => Promise<unknown> }).localizar = async (q) => { miras.push(q); return { x: 500, y: 100 * miras.length }; };
    await rodar(d);
    expect(miras).toEqual(["botão TRAJE", "botão TRAJE", "item Thor", "item Thor", "botão EQUIPAR"]);
  });
  it("item já escolhido e nada confirmado: procura o botão que confirma, uma vez", () => {
    const foi = ['clicar em "quadrado do Thor" → confira na foto se funcionou', 'clicar em "quadrado do Thor" → você JÁ tinha clicado'];
    expect(faltaConfirmar("quadrado do Thor", foi, "Equipa a skin do Thor")).toMatch(/EQUIPAR/);
    expect(faltaConfirmar("quadrado do Thor", foi.slice(0, 1), "Equipa a skin do Thor")).toBe("");
    expect(faltaConfirmar("botão TRAJE", ['clicar em "botão TRAJE" → você JÁ'], "Equipa a skin do Thor")).toBe("");
    expect(faltaConfirmar("quadrado do Thor", [...foi, 'clicar em "EQUIPAR" → já confirmado: um clique basta'], "Equipa a skin do Thor")).toBe("");
    expect(faltaConfirmar("quadrado do Thor", foi, "quanto custa o Thor?")).toBe("");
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

describe("menu de jogo: não repetir o que já valeu", () => {
  it("diz o próximo passo depois de cada clique", () => {
    expect(depoisNaCena("botão de busca (lupa) no topo", false, true)).toMatch(/escrever/);
    expect(depoisNaCena("", true, false)).toMatch(/RESULTADO/);
    expect(depoisNaCena("botão amarelo 'EQUIPAR'", false, true)).toMatch(/um clique basta/);
    expect(depoisNaCena("botão TRAJE", false, true)).toMatch(/JÁ tinha clicado/); expect(depoisNaCena("botão TRAJE", false, false)).toMatch(/confira na foto/);
    expect(botaoDeConfirmar("botão amarelo 'EQUIPAR' no canto")).toBe("equipar"); expect(botaoDeConfirmar("quadro do Thor")).toBe("");
  });
  it("a conclusão não promete o que não vai fazer", () => {
    expect(semPromessa("Foto antiga apagada. Vou apagar também o rascunho.")).toBe("Foto antiga apagada.");
    expect(semPromessa("Pronto, o Thor está equipado.")).toBe("Pronto, o Thor está equipado."); expect(semPromessa("Vou parar aqui.")).toBe("Vou parar aqui."); expect(semPromessa(undefined)).toBe("");
  });
});
