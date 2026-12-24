import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "", getAppPath: () => "", isPackaged: false }, nativeImage: {}, safeStorage: { isEncryptionAvailable: () => false }, shell: {} }));
import { diferenca, escolherSite, nomeDeSite, querAbrir, siteConhecido } from "../src/actions/sites";
import { jogoDaTela, jogoDoPedido } from "../src/services/lume/jogos/pedido";
import { definirLume, ehTarefaDoLume, type PonteDoLume } from "../src/services/lume/ponte";
import { entender } from "../src/services/lume/rapido";
import { ficouNaPesquisa } from "../src/services/lume/tarefa";
import { pedidoDeMarca } from "../src/services/marcarNaTela";

describe("os pedidos reais que deram errado em 24/12", () => {
  it("cadastro no GeoGuessr é tarefa, não partida", () => {
    for (const p of ["faz meu cadastro no geoguessr", "me ajuda no login do GeoGuessr", "entra na minha conta do chess"]) expect(jogoDoPedido(p)).toBeNull();
    expect(jogoDoPedido("me ajuda nessa partida de geoguessr")).toMatchObject({ jogo: "geoguessr", ensinar: true });
  });
  it("marcar no mapa é o palpite, não um desenho na tela", () => {
    expect(pedidoDeMarca("marca coreia do sul no mapa aqui")).toBeNull();
    expect(jogoDaTela("marca coreia do sul no mapa aqui", "GeoGuessr - Google Chrome", "https://www.geoguessr.com/game/x")).toMatchObject({ jogo: "geoguessr", ensinar: false });
    expect(jogoDaTela("faz meu cadastro aqui e joga", "GeoGuessr", "")).toBeNull();
    expect(pedidoDeMarca("circula o botão salvar")).not.toBeNull();
  });
  it("pedido de abrir não termina na página de pesquisa", () => {
    expect(ficouNaPesquisa("abre o GeoGuessr", "GeoGuessr - Pesquisa Google - Google Chrome")).toBe(true);
    expect(ficouNaPesquisa("abre o GeoGuessr", "GeoGuessr - Let's explore the world! - Google Chrome")).toBe(false);
    expect(ficouNaPesquisa("pesquisa GeoGuessr no Google", "GeoGuessr - Pesquisa Google")).toBe(false);
    expect(ficouNaPesquisa("abre o Google", "Google - Google Chrome")).toBe(false);
  });
});

describe("abre X abre o site X", () => {
  it("o nome vira endereço", () => {
    expect(entender("abre o GeoGuessr")).toMatchObject({ alvo: "geoguessr", abrir: true });
    expect(nomeDeSite("o site do Geo Guessr no Chrome")).toBe("geoguessr");
    expect(siteConhecido("geo guesser")).toBe("https://geoguessr.com");
    expect(siteConhecido("open guesser")).toBe("https://openguessr.com");
    expect(siteConhecido("openguessr.com")).toBe("https://openguessr.com");
    expect(siteConhecido("https://lichess.org/training")).toBe("https://lichess.org/training");
    for (const n of ["calculadora", "bloco de notas", "configurações", "meu trabalho"]) expect(siteConhecido(n)).toBeNull();
  });
  it("na busca, só o site que tem o nome", () => {
    const l = [{ url: "https://play.google.com/store/apps/details?id=duo" }, { url: "https://pt.wikipedia.org/wiki/Duolingo" }, { url: "https://www.duolingo.com/learn" }];
    expect(escolherSite("duolingo", l)).toBe("https://www.duolingo.com");
    expect(escolherSite("magazine luiza", [{ url: "https://www.magazineluiza.com.br/x" }])).toBe("https://www.magazineluiza.com.br");
    expect(escolherSite("brasil escola", [{ url: "https://brasilescola.uol.com.br/historia" }])).toBe("https://brasilescola.uol.com.br");
    expect(escolherSite("duolingo", l.slice(0, 2))).toBeNull(); expect(escolherSite("duolingo", [{ url: "nada" }])).toBeNull();
    expect(diferenca("guesser", "guessr")).toBe(1); expect(diferenca("a", "abcd")).toBe(3);
  });
  it("abrir não é pesquisar", () => {
    expect(querAbrir("abre o duolingo")).toBe(true); expect(querAbrir("pesquisa duolingo e abre")).toBe(false); expect(querAbrir("qual o preço do tênis")).toBe(false);
  });
});

it("\"continua\" só é do Lume quando há o que continuar", () => {
  const p = { ensinada: () => false, retoma: () => false } as unknown as PonteDoLume;
  definirLume(p); expect(ehTarefaDoLume("continua")).toBe(false);
  definirLume({ ...p, retoma: () => true }); expect(ehTarefaDoLume("continua")).toBe(true);
});
