import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getAppPath: () => "", isPackaged: false, on: () => {} }, globalShortcut: { register: () => true, unregister: () => {} }, nativeTheme: {}, safeStorage: {}, screen: {}, shell: {}, ipcMain: { on: () => {} }, BrowserWindow: class {} }));
vi.mock("../src/main/config", () => ({ getConfig: () => ({ lumeBloqueados: [] }), lerCofre: () => null, gravarCofre: () => {}, getGeminiKey: () => "" }));
import { mandouParar } from "../src/main/lume";
import { acharNome, nomeEResto, pacotesDaBusca } from "../src/services/acharApp";
import { programaDito } from "../src/actions/openUrl";
import { avisosDaMudanca, avisosDesde, falaDele, ferramentaDoLume, FERRAMENTAS_DO_LUME, ouvirAvisos, seguirTarefa } from "../src/services/lume/aoVivo";
import { acaoDoBotao, botaoDoPoker } from "../src/services/lume/jogos/botoes";
import { esquecerBotoes, jogar, type OpcoesDoJogo } from "../src/services/lume/jogos/jogar";
import { jogoDaConversa, jogoDoPedido, naoPodeJogar, podeValerDinheiro, querSolo } from "../src/services/lume/jogos/pedido";
import { definirLume, type PonteDoLume } from "../src/services/lume/ponte";

const tela = (textos: string[], titulo = "GeoGuessr - Google Chrome") => ({ titulo, textos: textos.join("\n") as never, elementos: [] });

describe("partida solo não é competitiva", () => {
  it("o menu do GeoGuessr, com as palavras do competitivo à vista, não barra", () => {
    expect(naoPodeJogar("geoguessr", tela(["Multiplayer", "Ranked", "Duels", "Singleplayer", "Daily Challenge"]), "https://www.geoguessr.com/")).toBe("");
    expect(naoPodeJogar("geoguessr", tela(["Desafio diário", "Ranked"]), "https://www.geoguessr.com/pt/challenge/abc123")).toBe("");
  });
  it("duelo valendo de verdade continua fora", () => {
    expect(naoPodeJogar("geoguessr", tela([]), "https://www.geoguessr.com/duels/3f1c9f0a-1111-2222-3333-444455556666")).not.toBe("");
  });
  it("o que ele disse em 24/12 pede uma partida sozinho", () => {
    for (const p of ["tá, mas inicia uma partida, pode ser solo, pode ser single player", "tá, mas joga aí alguma partida", "entra no desafio diário"]) expect(querSolo(p), p).toBe(true);
    expect(querSolo("joga xadrez com o meu amigo")).toBe(false);
  });
  it("'joga aí' é o jogo de que falavam", () => {
    expect(jogoDaConversa("joga aí", [{ texto: "abre o GeoGuessr" }, { texto: "Abri." }])?.jogo).toBe("geoguessr");
    expect(jogoDaConversa("joga aí", [{ texto: "que horas são" }])).toBeNull();
  });
});

describe("parar é só quando ele manda", () => {
  it("ordem curta para; frase de correção não", () => {
    for (const t of ["para", "Para!", "Lume, para", "chega", "cancela, por favor", "pode parar", "não, para"]) expect(mandouParar(t), t).toBe(true);
    for (const t of ["para a direita", "para o Japão não, para a Coreia", "não para", "vai para o mapa", "parece Jordânia"]) expect(mandouParar(t), t).toBe(false);
  });
});

describe("achar o app pelo nome", () => {
  const apps = ["GGPoker", "GitHub", "YouTube", "YouTube Music", "Nubank", "Google Play Store", "WhatsApp", "WhatsApp Business"];
  it("sem ligar para espaço, maiúscula e letra trocada", () => {
    expect(acharNome("GG Poker", apps)).toBe("GGPoker");
    expect(acharNome("git hub", apps)).toBe("GitHub");
    expect(acharNome("o aplicativo do GitHub", apps)).toBe("GitHub");
    expect(acharNome("youtube", apps)).toBe("YouTube");
    expect(acharNome("youtube music", apps)).toBe("YouTube Music");
    expect(acharNome("calculadora", apps)).toBeNull();
  });
  it("separa o nome do resto do pedido", () => {
    expect(nomeEResto("ggpoker, tenho o app instalado, e começa uma partida").nome).toBe("ggpoker");
    expect(nomeEResto("github").resto).toBe("");
  });
  it("da loja, só o que tem o mesmo nome", () => expect(pacotesDaBusca("<html></html>", "github")).toEqual([]));
  it("no PC, 'abre o GitHub' olha o programa antes; com 'site', não", () => {
    expect(programaDito("abre o GitHub")).toMatch(/github/i);
    expect(programaDito("abre o site do GitHub")).toBe("");
  });
});

describe("os botões do pôquer", () => {
  it("em português, inglês e com o valor junto", () => {
    expect(["Fold", "Check", "Call 40", "Pagar 1.200", "Raise to 80", "Desistir", "Apostar"].map(acaoDoBotao)).toEqual(["desistir", "passar", "pagar", "pagar", "aumentar", "desistir", "aumentar"]);
    expect(acaoDoBotao("Lobby")).toBeNull();
    expect(botaoDoPoker(["aumentar", "pagar"], ["Fold", "Call 40"])).toEqual({ acao: "pagar", nome: "Call 40" });
  });
  it("não acha o botão: ele mostra uma vez, e na próxima já sabe", async () => {
    esquecerBotoes();
    const cliques: { x: number; y: number }[] = []; let perguntas = 0, mao = 0;
    const cartas = [["As", "Ah"], ["Kd", "Ks"]], janela = { titulo: "Poker", processo: "poker", textos: "", elementos: [], l: 100, t: 50, w: 1000, h: 800 };
    const d = { pedido: "joga poker", conversa: [], sinal: new AbortController().signal, pid: 0, cor: "#fff", ms: 0,
      maos: { pedir: async (c: string, o: { x: number; y: number }) => {
        if (c === "clicar") { cliques.push({ x: o.x, y: o.y }); mao++; }
        if (c === "foto") return { jpg: "x", w: 100, h: 100, mini: `m${mao}` };
        return c === "janela" || c === "caixa" ? janela : { url: "" };
      } },
      abrirFoto: () => ({ w: 100, h: 100, d: new Uint8Array(40_000) }), avisar: () => {}, desenhar: () => {}, liberarPonto: async () => {}, narrar: async () => {}, confirmar: async () => true,
      localizar: async () => null, mostreOnde: async () => { perguntas++; mao++; return { x: 600, y: 700, nome: "", clicou: true }; },
      ver: async () => (cartas[mao] ? { naMesa: true, botoes: ["Raise"], comecar: "", minhaVez: true, minhas: cartas[mao], mesa: [], pote: 30, pagar: 10, rivais: 1, dinheiroReal: false } : { naMesa: false, botoes: [], comecar: "", minhaVez: false, minhas: [], mesa: [], pote: 0, pagar: 0, rivais: 0, dinheiroReal: true }),
    };
    const r = await jogar(jogoDoPedido("joga poker")!, d as unknown as OpcoesDoJogo);
    expect(perguntas).toBe(1);
    expect(cliques).toEqual([{ x: 600, y: 700 }]);
    expect(r?.texto).toContain("2 mãos");
  }, 40_000);
  it("só pergunta do dinheiro quando pode valer", () => {
    expect(podeValerDinheiro({ titulo: "Texas Hold'em grátis", textos: "fichas de brincadeira" as never, elementos: [], processo: "chrome" }, "https://poker.exemplo.com", "joga poker com fichas de mentira")).toBe(false);
  });
});

describe("o Lume ao vivo", () => {
  type E = Parameters<typeof seguirTarefa>[0];
  let e: E, feitos: string[], acabar: (t: string) => void;
  const por = (p: Partial<E>) => { e = { ...e, ...p }; seguirTarefa(e); };
  beforeEach(() => {
    e = { trabalhando: false, pedido: "", agora: "", passos: [], pergunta: "", confirma: "", fim: null }; feitos = []; seguirTarefa(e); ouvirAvisos(null);
    definirLume({ estado: () => e, recado: (t: string) => { if (!e.trabalhando) return false; feitos.push(`recado ${t}`); return true; }, responder: (s: boolean) => { feitos.push(s ? "sim" : "não"); por({ confirma: "" }); return true; },
      parar: () => { feitos.push("parar"); por({ trabalhando: false, fim: { fim: "parado", texto: "Parei." } }); acabar?.("Parei."); },
      usar: (p: string) => { feitos.push(p); por({ trabalhando: true, pedido: p, fim: null }); return new Promise((ok) => { acabar = (t) => { if (e.trabalhando) por({ trabalhando: false, fim: { fim: "feito", texto: t } }); ok({ fim: "feito", texto: t }); }; }); } } as unknown as PonteDoLume);
  });
  it("começa, devolve a conversa na hora e avisa no fim, uma vez só", async () => {
    const ditos: string[] = []; ouvirAvisos((t) => ditos.push(t));
    expect((await ferramentaDoLume("lume_fazer", { pedido: "joga geoguessr" }, "joga geoguessr", 20)).resultado).toContain("Comecei");
    por({ passos: [{ texto: "Parece Jordânia.", em: 5, voz: true }] });
    acabar("Chutei Jordânia.");
    expect(ditos).toHaveLength(2); expect(ditos[0]).toContain("Parece Jordânia"); expect(ditos[1]).toContain("terminou: Chutei Jordânia");
  });
  it("acabou rápido: o resultado volta na ferramenta, sem aviso repetido", async () => {
    const ditos: string[] = []; ouvirAvisos((t) => ditos.push(t));
    const r = ferramentaDoLume("lume_fazer", { pedido: "abre a calculadora" }, "abre a calculadora", 500); acabar("Abri a calculadora.");
    expect((await r).resultado).toBe("Abri a calculadora."); expect(ditos).toEqual([]);
  });
  it("no meio: corrige, responde e para", async () => {
    await ferramentaDoLume("lume_fazer", { pedido: "joga geoguessr" }, "", 10);
    expect((await ferramentaDoLume("lume_dizer", { texto: "não, é na Coreia" }, "")).resultado).toContain("Passei");
    expect((await ferramentaDoLume("lume_fazer", { pedido: "marca na Coreia" }, "")).resultado).toContain("Já tinha");
    await ferramentaDoLume("lume_parar", {}, "para"); expect(feitos).toContain("parar");
  });
  it("licença: só a voz dele decide", async () => {
    por({ trabalhando: true, confirma: "Enviar o e-mail" });
    expect((await ferramentaDoLume("lume_dizer", { texto: "sim" }, "que horas são")).resultado).toContain("não ouvi"); expect(feitos).toEqual([]);
    expect(falaDele("que horas são")).toBeNull(); expect(falaDele("sim, pode")).toContain("deixou"); expect(feitos).toEqual(["sim"]);
    expect(falaDele("sim")).toBeNull();
  });
  it("a restrição que ele falou vai junto, mesmo se o modelo esquecer", async () => {
    await ferramentaDoLume("lume_fazer", { pedido: "escreve o e-mail" }, "escreve o e-mail mas não envia", 10); expect(feitos[0]).toContain("não envia");
  });
  it("o celular espera o próximo aviso e não recebe os velhos", async () => {
    const { ate, textos } = await avisosDesde(undefined); expect(textos).toEqual([]);
    const v = avisosDesde(ate, 1000); por({ trabalhando: true, pergunta: "Qual conta?" }); expect((await v).textos[0]).toContain("Qual conta?");
    expect((await avisosDesde(ate + 1, 20)).textos).toEqual([]);
  });
  it("gravando uma aula, não fala; no celular dá para escolher onde", () => {
    expect(avisosDaMudanca({ ...e, trabalhando: true, gravando: true }, { ...e, fim: { fim: "feito", texto: "Aprendi." } })).toEqual([]);
    expect(JSON.stringify(FERRAMENTAS_DO_LUME(true))).toContain('"onde"'); expect(JSON.stringify(FERRAMENTAS_DO_LUME(false))).not.toContain('"onde"');
  });
});
