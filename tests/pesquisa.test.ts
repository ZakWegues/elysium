import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp" }, safeStorage: {} }));
vi.mock("../src/main/config", () => ({ getTavilyKey: () => "" }));
const { lerLink } = vi.hoisted(() => ({ lerLink: vi.fn() }));
vi.mock("../src/services/leitorDeLink", async (original) => ({ ...(await original<object>()), lerLink }));
import { achadosDaExa, acharNaWeb, consultaDeBusca, falaDoAssunto, intercalar, juntarMaterial, noticiasDoRss, separarUsadas, trechosRelevantes } from "../src/services/pesquisa";
import { decodificarPagina, extrairTextoLegivel } from "../src/services/leitorDeLink";
import { modeloBloqueado, zerarCotas } from "../src/services/cotaProvedores";

const RSS = `<rss><channel><title>x</title><item><title>Time A vence &amp; lidera</title><link>http://www.bing.com/news/apiclick.aspx?ref=x&amp;url=https%3a%2f%2fjornal.com.br%2fa&amp;c=1</link><description><![CDATA[Resumo <b>do</b> jogo]]></description><pubDate>Sun, 20 Dec 2026 22:00:00 GMT</pubDate></item></channel></rss>`;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });

describe("pesquisa do app (21/12)", () => {
  beforeEach(() => { zerarCotas(); vi.unstubAllGlobals(); lerLink.mockReset(); });

  it("tira o pedido e deixa só a pergunta", () => {
    expect(consultaDeBusca("Ely, pesquisa pra mim quem ganhou o jogo ontem")).toBe("quem ganhou o jogo ontem");
    expect(consultaDeBusca("Pesquise na internet sobre o Duna 3\nResponda em 3 linhas")).toBe("o Duna 3");
    expect(consultaDeBusca("quanto custa um PS5?")).toBe("quanto custa um PS5?");
  });

  it("notícias: o endereço do jornal, não o redirecionador", () => {
    const [n] = noticiasDoRss(RSS);
    expect(n).toMatchObject({ titulo: "Time A vence & lidera", url: "https://jornal.com.br/a", trecho: "Resumo do jogo" });
    expect(n.data).toBeTruthy();
    expect(noticiasDoRss("<html>")).toEqual([]);
  });

  it("Exa: um achado por bloco", () => {
    const r = achadosDaExa("Title: Um\nURL: https://a.com/1\nPublished: 2026-12-20T00:00:00Z\nHighlights:\nlinha 1\nlinha 2\n\nTitle: Dois\nURL: https://b.com\n");
    expect(r.map((x) => [x.titulo, x.url, x.trecho])).toEqual([["Um", "https://a.com/1", "linha 1 linha 2"], ["Dois", "https://b.com", ""]]);
  });

  it("um por site, alternando as listas", () => {
    const a = (url: string) => ({ titulo: url, url, trecho: "" });
    expect(intercalar([[a("https://x.com/1"), a("https://www.x.com/2"), a("https://y.com")], [a("https://z.com")]]).map((i) => i.url)).toEqual(["https://x.com/1", "https://z.com", "https://y.com"]);
  });

  it("da página, os pedaços do assunto; tela de login não conta como conteúdo", () => {
    const enchimento = Array.from({ length: 80 }, (_, i) => `Parágrafo qualquer número tal sobre jardinagem e plantas ${i}`).join("\n");
    const t = trechosRelevantes(`Começo da página com texto.\n${enchimento}\nO preço do console caiu para R$ 3.999 em dezembro.`, "preço do console", 600);
    expect(t).toContain("R$ 3.999");
    expect(t.length).toBeLessThanOrEqual(620);
    expect(falaDoAssunto("Olá! Para continuar, acesse sua conta. Usamos cookies.", "PS5 Pro preço Brasil")).toBe(false);
    expect(falaDoAssunto("O PS5 Pro tem preço novo no Brasil", "PS5 Pro preço Brasil")).toBe(true);
  });

  it("separa as fontes usadas e tira as marcas do texto", () => {
    const f = [1, 2, 3].map((n) => ({ titulo: `t${n}`, url: `https://${n}.com` }));
    expect(separarUsadas("Ganhou por 2 a 0 [1].\nFONTES: 3, 1", f)).toEqual({ texto: "Ganhou por 2 a 0.", fontes: [f[2], f[0]] });
    expect(separarUsadas("Sem linha de fontes.", f).fontes).toHaveLength(3);
  });

  it("um buscador recusou (com HTTP 200): vai na hora para o outro e ele fica fora", async () => {
    vi.stubGlobal("fetch", async (url: string) => url.includes("firecrawl")
      ? json({ error: "limite" }, 429)
      : json({ result: { content: [{ text: "Title: Achei\nURL: https://a.com\nHighlights:\nok" }] } }));
    expect((await acharNaWeb("x")).map((a) => a.url)).toEqual(["https://a.com"]);
    expect(modeloBloqueado("busca", "firecrawl")).toBe(true);
    vi.stubGlobal("fetch", async () => json({ result: { isError: true, content: [{ text: "rate limited" }] } }));
    expect(await acharNaWeb("x")).toEqual([]);
    expect(modeloBloqueado("busca", "exa")).toBe(true);
  });

  it("página lenta não segura a resposta: fica o trecho do buscador", async () => {
    vi.stubGlobal("fetch", async () => json({ data: { web: [{ url: "https://lenta.com", title: "Lenta", description: "trecho do console" }, { url: "https://boa.com", title: "Boa", description: "console" }] } }));
    lerLink.mockImplementation((u: string) => u.includes("lenta") ? new Promise(() => {}) : Promise.resolve({ titulo: "", url: u, texto: "O console novo custa R$ 10" }));
    const t0 = Date.now();
    const m = await juntarMaterial("console novo", { prazoPaginaMs: 60 });
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(m?.texto).toContain("trecho do console");
    expect(m?.texto).toContain("R$ 10");
    expect(m?.fontes).toHaveLength(2);
  });

  it("site antigo: acento pelo charset e pelas entidades", () => {
    expect(decodificarPagina(Buffer.from("<meta charset=\"iso-8859-1\">Grêmio", "latin1"))).toContain("Grêmio");
    expect(decodificarPagina(Buffer.from("Grêmio", "utf8"), "text/html")).toBe("Grêmio");
    expect(extrairTextoLegivel("<p>visualiza&ccedil;&otilde;es &Aacute;gua</p>").texto).toBe("visualizações Água");
  });
});
