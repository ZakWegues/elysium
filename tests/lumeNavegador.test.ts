import { expect, it } from "vitest";
import { siteConhecido } from "../src/actions/sites";
import { fazerGesto, gestoDeJanela } from "../src/services/lume/janelas";
import { lugarDireto, porZonas, zonaDoPedido, zonaErrada } from "../src/services/lume/navegador";
import type { JanelaAberta } from "../src/services/lume/programas";
import type { Elemento } from "../src/services/lume/tipos";

const el = (id: number, tipo: string, nome: string, x: number, y: number, mais: Partial<Elemento> = {}): Elemento => ({ id, tipo, nome, x, y, l: x - 20, t: y - 10, w: 40, h: 20, ...mais });
/** O Chrome aberto num cardápio, que também tem um "Menu". */
const PAGINA = el(1, "Document", "Cantina do Zé", 640, 410, { l: 0, t: 100, w: 1280, h: 620 });
const CARDAPIO = [el(2, "TabItem", "Cantina do Zé", 100, 15, { estado: "selecionado" }), el(3, "TabItem", "YouTube", 260, 15), el(4, "Button", "Chrome", 1250, 50), PAGINA, el(5, "Hyperlink", "Menu", 300, 140), el(6, "Hyperlink", "Reservas", 400, 140)];
async function fazer(pedido: string, o: { elementos?: Elemento[]; janelas?: JanelaAberta[]; foco?: string } = {}) {
  let abertas: JanelaAberta[] = o.janelas ?? [{ h: 1, titulo: "Cantina do Zé - Google Chrome", processo: "chrome", frente: true }]; const foi: string[] = [], abriu: string[] = [];
  const g = gestoDeJanela(pedido); if (!g) return { texto: null, foi, abriu };
  const r = await fazerGesto(g, { pid: 0, esperar: async () => {}, abrir: async (n) => { abriu.push(n); abertas = [{ h: 7, titulo: "Nova guia - Google Chrome", processo: "chrome", frente: true }, ...abertas.map((j) => ({ ...j, frente: false }))]; return { passos: [], fim: "ok" }; }, nome: () => null, confirmar: async () => true,
    maos: { pedir: async (c: string, d: Record<string, unknown> = {}) => {
      if (c === "janelas") return { janelas: abertas } as never;
      if (c === "janela") return { titulo: abertas[0]?.titulo, processo: abertas[0]?.processo, elementos: o.elementos ?? CARDAPIO } as never;
      if (c === "focado") return { nome: "", tipo: o.foco ?? "Document", processo: "chrome" } as never;
      foi.push([c, d.h, d.combo ?? d.texto, d.x].filter((v) => v !== undefined).join(" ")); return {} as never;
    } } });
  return { texto: r?.fim ?? null, foi, abriu };
}

it("histórico do Chrome num cardápio: vai no do Chrome, sem clicar no Menu da página", async () => {
  for (const t of ["entra no histórico do meu Chrome", "abre o histórico do Chrome", "abre o histórico", "me mostra o histórico do navegador", "vai no histórico de navegação", "Entrar no histórico do google chrome"])
    expect(await fazer(t), t).toEqual({ texto: "Abri o histórico do navegador.", foi: ["tecla ctrl+h"], abriu: [] });
  expect((await fazer("abre o menu do Chrome")).foi).toEqual(["tecla alt+f"]); expect((await fazer("clica nos três pontinhos do navegador")).foi).toEqual(["tecla alt+f"]);
});
it("sem dizer de quem é, o que está na página ganha; fora do navegador, é do outro programa", async () => {
  expect((await fazer("abre o histórico", { elementos: [...CARDAPIO, el(7, "Hyperlink", "Histórico", 500, 140)] })).texto).toBeNull();
  const noDiscord: JanelaAberta[] = [{ h: 2, titulo: "geral - Discord", processo: "Discord", frente: true }, { h: 1, titulo: "x - Google Chrome", processo: "chrome" }];
  expect((await fazer("abre o histórico", { janelas: noDiscord })).texto).toBeNull(); expect((await fazer("abre o histórico do chrome", { janelas: noDiscord })).foi).toEqual(["trazer 1", "tecla ctrl+h"]);
  for (const t of ["abre o menu", "clica em menu", "abre os downloads", "abre as configurações", "histórico de pedidos", "abre o menu do restaurante", "abre o chrome", "fecha o chrome"]) expect(gestoDeJanela(t)?.op === "navegador", t).toBe(false);
});
it("sem navegador aberto, abre um; no navegador que ele disse", async () => {
  expect(await fazer("abre os downloads do navegador", { janelas: [] })).toMatchObject({ abriu: ["navegador"], foi: ["tecla ctrl+j"] });
  const dois: JanelaAberta[] = [{ h: 1, titulo: "a - Google Chrome", processo: "chrome", frente: true }, { h: 2, titulo: "b - Microsoft Edge", processo: "msedge" }];
  expect((await fazer("abre o histórico do Edge", { janelas: dois })).foi).toEqual(["trazer 2", "tecla ctrl+h"]);
  expect((await fazer("abre as configurações do edge", { janelas: dois })).foi).toEqual(["trazer 2", "tecla ctrl+t", "escrever edge://settings", "tecla delete", "tecla enter"]);
});
it("o resto do navegador pelo teclado", async () => {
  const foi = async (t: string) => (await fazer(t)).foi;
  expect(await foi("abre uma aba nova no Chrome")).toEqual(["tecla ctrl+t"]); expect(await foi("abre as extensões do Chrome")).toEqual(["tecla ctrl+t", "escrever chrome://extensions", "tecla delete", "tecla enter"]);
  expect(await foi("bota o zoom em 150%")).toEqual(["tecla ctrl+0", ...Array(3).fill("tecla ctrl+mais")]); expect(await foi("zoom normal")).toEqual(["tecla ctrl+0"]); expect(await foi("aumenta o zoom")).toEqual(["tecla ctrl+mais", "tecla ctrl+mais"]);
  expect(await foi("salva essa página nos favoritos")).toEqual(["tecla ctrl+d", "tecla enter"]); expect(await foi("copia o link da página")).toEqual(["tecla ctrl+l", "tecla ctrl+c"]); expect(await foi("duplica a aba")).toEqual(["tecla ctrl+l", "tecla alt+enter"]);
  expect(await foi("procura sobremesa nessa página")).toEqual(["tecla ctrl+f", "escrever sobremesa", "tecla enter"]); expect(await foi("coloca em tela cheia")).toEqual(["tecla f11"]);
  const l = await fazer("limpa o histórico do Chrome"); expect(l.foi).toEqual(["tecla ctrl+shift+delete"]); expect(l.texto).toContain("Confira");
});
it("aba pelo nome da página", async () => {
  expect(await fazer("vai pra aba do YouTube")).toMatchObject({ texto: 'Fui para a aba "YouTube".', foi: ["clicar 260"] });
  expect((await fazer("fecha a aba do youtube")).foi).toEqual(["clicar 260", "tecla ctrl+w"]); expect((await fazer("vai na aba do Gmail")).texto).toBeNull();
});
it("vídeo do YouTube: uma letra, e nunca dentro de um campo", async () => {
  const yt: JanelaAberta[] = [{ h: 1, titulo: "Aula - YouTube - Google Chrome", processo: "chrome", frente: true }];
  expect((await fazer("pausa o vídeo", { janelas: yt })).foi).toEqual(["tecla k"]); expect((await fazer("coloca o vídeo em tela cheia", { janelas: yt })).foi).toEqual(["tecla f"]); expect((await fazer("pula 10 segundos", { janelas: yt })).foi).toEqual(["tecla l"]);
  expect((await fazer("pausa o vídeo", { janelas: yt, foco: "Edit" })).texto).toBeNull(); expect((await fazer("pausa o vídeo")).texto).toBeNull();
});
it("cada botão sabe de quem é", () => {
  const z = porZonas({ titulo: "x", processo: "chrome", elementos: CARDAPIO }).elementos;
  expect(z.filter((e) => e.zona === "navegador").map((e) => e.nome)).toEqual(["Cantina do Zé", "YouTube", "Chrome"]); expect(z.find((e) => e.nome === "Menu")?.zona).toBe("pagina");
  expect(porZonas({ titulo: "x", processo: "Discord", elementos: CARDAPIO }).elementos[0].zona).toBeUndefined();
  expect(zonaDoPedido("clica no menu do Chrome")).toBe("navegador"); expect(zonaDoPedido("abre o menu do site")).toBe("pagina"); expect(zonaDoPedido("abre o menu")).toBe(""); expect(zonaDoPedido("abre o YouTube no Chrome")).toBe("");
  expect(zonaErrada("abre o menu do chrome e vai em histórico", "Menu", "pagina")).toBe(true); expect(zonaErrada("abre o menu do chrome", "Chrome", "navegador")).toBe(false); expect(zonaErrada("abre a aba do chrome e clica em Reservas", "Reservas", "pagina")).toBe(false);
});
it("lugares dentro dos sites saem pelo endereço", () => {
  const l = (t: string, antes = "", cel = false) => lugarDireto(t, antes, siteConhecido, cel)?.url ?? null;
  expect(l("abre o histórico do YouTube")).toBe("https://www.youtube.com/feed/history"); expect(l("vai nas inscrições do youtube")).toBe("https://www.youtube.com/feed/subscriptions"); expect(l("entra no histórico", "abre o youtube")).toBe("https://www.youtube.com/feed/history");
  expect(l("abre os enviados do gmail")).toBe("https://mail.google.com/mail/u/0/#sent"); expect(l("me mostra as tarefas pendentes do classroom")).toBe("https://classroom.google.com/u/0/a/not-turned-in/all"); expect(l("abre o carrinho da amazon")).toBe("https://www.amazon.com.br/gp/cart/view.html");
  expect(l("abre a biblioteca da steam")).toBe("steam://open/games"); expect(l("abre a biblioteca da steam", "", true)).toBeNull(); expect(l("cria um documento novo no google docs")).toBe("https://docs.new");
  for (const t of ["abre o youtube", "abre o histórico", "manda mensagem no instagram pra Ana", "pesquisa histórico do Brasil no youtube", "abre o histórico do Chrome", "abre a pasta de jogos", "toca as curtidas do spotify", "que horas são"]) expect(l(t), t).toBeNull();
});
