import { expect, it } from "vitest";
import { fazerGesto, gestoDeJanela, paginaDeAjustes, pastaComum } from "../src/services/lume/janelas";
import { dividir } from "../src/services/lume/partes";
import { acharPrograma, type JanelaAberta } from "../src/services/lume/programas";

const APPS = ["Paint", "Discord", "Google Chrome", "Calculadora", "Bloco de notas"].map((nome) => ({ nome, appId: nome, exe: nome === "Google Chrome" ? "chrome" : undefined }));
const J: JanelaAberta[] = [{ h: 1, titulo: "Sem título - Paint", processo: "mspaint", frente: true }, { h: 2, titulo: "geral - Discord", processo: "Discord" }, { h: 3, titulo: "YouTube - Google Chrome", processo: "chrome" }, { h: 9, titulo: "", processo: "keepass", bloqueada: true }];
async function fazer(pedido: string, ok = true, presas: number[] = []) {
  let abertas = [...J]; const foi: string[] = [], pediu: string[] = [];
  const r = await fazerGesto(gestoDeJanela(pedido)!, { pid: 0, esperar: async () => {}, abrir: async () => null, nome: (d) => acharPrograma(d, APPS), confirmar: async (m) => { pediu.push(m); return ok; },
    maos: { pedir: async (c: string, d: Record<string, unknown> = {}) => {
      if (c === "janelas") return { janelas: abertas } as never; if (c === "area_util") return { x: 0, y: 0, largura: 1000, altura: 500 } as never;
      foi.push([c, d.h, d.acao ?? d.combo, d.x].filter((v) => v !== undefined).join(" ")); if (d.acao === "fechar" && !presas.includes(d.h as number)) abertas = abertas.filter((j) => j.h !== d.h); return {} as never;
    } } });
  return { texto: r?.fim ?? null, foi, pediu };
}

it("fecha, minimiza e maximiza o programa certo", async () => {
  expect(await fazer("fecha o Paint")).toEqual({ texto: "Fechei Paint.", foi: ["gesto 1 fechar"], pediu: [] });
  expect((await fazer("minimiza o discord")).foi).toEqual(["gesto 2 minimizar"]); expect((await fazer("maximiza essa janela")).foi).toEqual(["gesto 1 maximizar"]);
  expect((await fazer("fecha o navegador")).foi).toEqual(["gesto 3 fechar"]);
});
it("coisa por salvar: diz que ficou aberto em vez de dizer que fechou", async () => { expect((await fazer("fecha o paint", true, [1])).texto).toContain("Paint continua aberto"); });
it("\"ela\" e o verbo sozinho são a janela da frente; \"fecha isso\" não fecha a janela inteira", async () => {
  expect((await fazer("joga ela pra esquerda")).foi).toEqual(["por 1 0"]); expect((await fazer("maximiza")).foi).toEqual(["gesto 1 maximizar"]);
  expect(gestoDeJanela("fecha isso")).toBeNull(); expect(gestoDeJanela("fecha ela")).toBeNull(); expect(gestoDeJanela("fecha essa janela")).toEqual({ op: "fechar", alvo: "" });
  expect(dividir("abre o paint e maximiza", ["Paint"]).partes).toEqual(["abre o paint", "maximiza"]);
});
it("jeitos de falar: os dois, na esquerda, em dois lugares, espera e fecha", async () => {
  const n = APPS.map((a) => a.nome), p = (t: string) => dividir(t, n).partes;
  expect(p("abre a calculadora e o paint e deixa os dois lado a lado")).toEqual(["abre a calculadora", "abre o paint", "deixa os dois lado a lado"]);
  expect((await fazer("deixa os dois lado a lado")).foi).toEqual(["por 2 500", "por 1 0"]);
  expect(p("abre o discord na esquerda e o google chrome na direita")).toEqual(["abre o discord na esquerda", "abre o google chrome na direita"]); expect((await fazer("abre o discord na esquerda")).foi).toEqual(["por 2 0"]);
  expect(p("pesquisa tênis no mercado livre e na amazon")).toEqual(["pesquisa tênis no mercado livre", "pesquisa tênis no amazon"]); expect(p("pesquisa receita no forno e no fogão")).toHaveLength(1);
  expect(p("abre o paint, espera 5 segundos e fecha")).toEqual(["abre o paint", "espera 5 segundos", "fecha o paint"]); expect(gestoDeJanela("espera 2 minutos")).toEqual({ op: "esperar", ms: 120000 });
});
it("fechar tudo pergunta antes, e não toca no bloqueado", async () => {
  const nao = await fazer("fecha tudo", false); expect(nao.foi).toEqual([]); expect(nao.pediu[0]).toContain("3 janelas"); expect(nao.pediu[0]).not.toContain("keepass");
  expect((await fazer("fecha todas as janelas")).foi).toEqual(["gesto 1 fechar", "gesto 2 fechar", "gesto 3 fechar"]);
});
it("lado a lado e nas metades", async () => {
  expect((await fazer("deixa o discord e o chrome lado a lado")).foi).toEqual(["por 3 500", "por 2 0"]);
  expect((await fazer("joga o paint pra direita")).foi).toEqual(["por 1 500"]);
});
it("aba nova vai para o navegador mesmo com outra coisa na frente", async () => { expect((await fazer("abre uma aba nova")).foi).toEqual(["trazer 3", "tecla ctrl+t"]); expect((await fazer("atualiza a página")).foi).toEqual(["trazer 3", "tecla f5"]); });
it("o que não é janela segue para o cérebro", async () => {
  expect((await fazer("fecha o aviso")).texto).toBeNull();
  for (const t of ["volta pro começo do texto", "abre o discord", "fecha a conta do mercado e me fala o total de tudo que eu gastei nesse mês inteiro com isso", "deixa isso lado a lado", "bota o fone no carrinho", "atualiza o app"]) expect(gestoDeJanela(t), t).toBeNull();
});
it("lista de fechar vira uma parte para cada", () => {
  const n = APPS.map((a) => a.nome); expect(dividir("fecha o discord, o paint e a calculadora", n).partes).toEqual(["fecha o discord", "fecha o paint", "fecha a calculadora"]);
  expect(dividir("minimiza o paint e o discord", n).partes).toEqual(["minimiza o paint", "minimiza o discord"]); expect(dividir("abre o discord e o paint", n).partes).toEqual(["abre o discord", "abre o paint"]);
  expect(dividir("deixa o discord e o paint lado a lado", n).partes).toHaveLength(1); expect(dividir("fecha o aviso e a propaganda", n).partes).toHaveLength(1);
});
it("páginas de Configurações e pastas", () => {
  expect(paginaDeAjustes("configuracoes de bluetooth")?.uri).toBe("ms-settings:bluetooth"); expect(paginaDeAjustes("as configurações de som")?.uri).toBe("ms-settings:sound"); expect(paginaDeAjustes("configurações do windows update")?.uri).toBe("ms-settings:windowsupdate");
  expect(paginaDeAjustes("configurações do discord")).toBeNull(); expect(paginaDeAjustes("bluetooth")?.uri).toBe("ms-settings:bluetooth"); expect(paginaDeAjustes("som")).toBeNull();
  expect(pastaComum("a pasta de downloads")?.chave).toBe("downloads"); expect(pastaComum("documentos")?.chave).toBe("documents"); expect(pastaComum("musicas")).toBeNull(); expect(pastaComum("a pasta de fotos")?.chave).toBe("pictures");
});
it("\"menos o Discord\" deixa o Discord quieto; nome desconhecido não fecha nada", async () => {
  expect(await fazer("fecha tudo menos o chrome e o discord")).toMatchObject({ texto: "Fechei tudo, menos chrome e discord.", foi: ["gesto 1 fechar"] });
  expect((await fazer("minimiza tudo menos o discord")).foi).toEqual(["gesto 1 minimizar", "gesto 3 minimizar"]);
  expect(await fazer("fecha tudo menos o photoshop")).toEqual({ texto: null, foi: [], pediu: [] });
});
it("outra tela, copiar, colar e rolar", async () => {
  expect((await fazer("passa o discord pra outra tela")).foi).toEqual(["trazer 2", "tecla win+shift+direita"]);
  expect((await fazer("copia")).foi).toEqual(["tecla ctrl+c"]); expect((await fazer("cola")).foi).toEqual(["tecla ctrl+v"]);
  expect((await fazer("desce mais um pouco")).foi).toEqual(["tecla pagedown"]); expect((await fazer("sobe a página")).foi).toEqual(["tecla pageup"]);
  for (const t of ["copia esse texto", "cola a foto no paint", "desce o volume", "sobe o arquivo"]) expect(gestoDeJanela(t)).toBeNull();
});
