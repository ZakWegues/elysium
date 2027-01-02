import { describe, expect, it } from "vitest";
import { dicaDaQueixa, paginaDeAjustes, telaDoAjuste } from "../src/services/lume/janelas";
import { telaDaChave } from "../src/services/lume/maosDoCelular";
import { ehTarefaDoLume } from "../src/services/lume/ponte";
import { atalho } from "../src/services/lume/rapido";
import { motivoParaConfirmar, pediuIsso, vozCurta } from "../src/services/lume/regras";
import type { Elemento } from "../src/services/lume/tipos";
import { dividir } from "../src/services/lume/partes";

describe("Lume: reclamou, ele acha o ajuste", () => {
  const casos: [string, string][] = [["o mouse tá muito rápido", "mousetouchpad"], ["a letra tá muito pequena", "easeofaccess-display"], ["a tela tá meio amarelada", "nightlight"], ["muita coisa abre sozinha com o pc", "startupapps"], ["meu pc dorme toda hora", "powersleep"], ["meu disco tá quase cheio", "storagesense"], ["meu microfone tá baixo", "sound"], ["o pc tá sem som", "sound"], ["o som não sai", "sound"], ["o bluetooth não conecta", "bluetooth"], ["a tela ficou esticada", "display"], ["o teclado tá trocando as letras", "regionlanguage"], ["a hora tá errada", "dateandtime"]];
  it.each(casos)("%s", (q, pagina) => { expect(telaDoAjuste(q)).toBe(`ms-settings:${pagina}`); expect(dicaDaQueixa(q)).toContain("reclamando"); expect(ehTarefaDoLume(q)).toBe(true); });
  it.each([["mano, ajeita o mouse que tá muito rápido aí", "mousetouchpad"], ["ajeita a letra que tá pequena demais", "easeofaccess-display"], ["o bluetooth não conecta, me ajuda", "bluetooth"], ["cara, a internet tá muito lenta, resolve isso", "network-status"], ["tem como arrumar o teclado que tá trocando as letras?", "regionlanguage"], ["tô sem internet", "network-status"], ["o wifi fica caindo toda hora", "network-wifi"], ["a tela fica piscando", "display-advanced"], ["o windows fica reiniciando sozinho", "windowsupdate"]])("do jeito que ele fala: %s", (q, pagina) => {
    expect(telaDoAjuste(q)).toBe(`ms-settings:${pagina}`); expect(dicaDaQueixa(q)).toMatch(/reclamando.*Nesta página, olhe: /); expect(dicaDaQueixa(q, true)).not.toContain("Nesta página");
  });
  it("mais páginas pelo nome, e nada de roubar o que é do app aberto", () => {
    for (const [q, u] of [["configurações de vpn", "network-vpn"], ["configurações do modo de jogo", "gaming-gamemode"], ["configurações da taxa de atualização", "display-advanced"], ["as configurações da tela de bloqueio", "lockscreen"], ["configurações de acessibilidade", "easeofaccess"], ["configurações de tela", "display"], ["configurações de programas padrão", "defaultapps"]]) expect(paginaDeAjustes(q)?.uri, q).toBe(`ms-settings:${u}`);
    for (const q of ["configurações da conta", "configurações de legendas", "configurações de privacidade do Instagram"]) expect(paginaDeAjustes(q), q).toBeNull();
  });
  it("no celular abre a tela do Android", () => { expect(telaDaChave("a letra tá muito pequena")).toBe("ajustes_DISPLAY"); expect(telaDaChave("a letra do celular tá muito pequena")).toBe("ajustes_DISPLAY"); });
  it("pedido e conversa não viram queixa", () => { expect(dicaDaQueixa("liga o bluetooth")).toBe(""); for (const t of ["a tela tá linda", "meu pc é bom", "o mouse quebrou", "a hora não passa", "meu teclado é novo"]) expect(telaDoAjuste(t), t).toBeNull(); });
});
describe("Lume: clica pelo nome incompleto", () => {
  const e = (nome: string, zona?: Elemento["zona"], tipo = "Button"): Elemento => ({ id: 1, tipo, nome, valor: "", estado: "", foco: false, x: nome.length, y: 5, l: 0, t: 0, w: 9, h: 9, ...(zona ? { zona } : {}) }) as Elemento;
  const faz = (pedido: string, ...els: Elemento[]) => atalho(pedido, { titulo: "", processo: "chrome", elementos: els }, async () => ({ elementos: [], coberto: false }), []).then((r) => r?.passos[0].alvo ?? null);
  it("só quando um botão só tem todas as palavras", async () => {
    expect(await faz("clica em exportar", e("Exportar relatório"), e("Imprimir"))).toBe("Exportar relatório");
    expect(await faz("clica em exportar", e("Exportar relatório"), e("Exportar planilha"))).toBeNull();
    expect(await faz("clica em porta", e("Exportar relatório"))).toBeNull();
  });
  it("dois iguais no navegador: vale o da página, a não ser que ele diga", async () => {
    const dele = { ...e("Menu", "navegador"), x: 77 }, seu = { ...e("Menu", "pagina"), x: 11 };
    const x = (p: string) => atalho(p, { titulo: "", processo: "chrome", elementos: [dele, seu] }, async () => ({ elementos: [], coberto: false }), []).then((r) => r?.passos[0].x);
    expect(await x("clica em menu")).toBe(11);
  });
});
describe("Lume: só confirma o que manda, compra ou apaga", () => {
  const clica = (alvo: string, pedido: string, arriscado = true) => motivoParaConfirmar({ acao: "clicar", alvo, fala: "Clicando", arriscado } as never, { nomeNoPonto: alvo, pedido });
  it.each([["Instalar", "instala o Telegram"], ["Aceitar todos", "aceita os cookies"], ["Permitir", "deixa o site usar o microfone"], ["Sair da conta", "sai da minha conta do YouTube"]])("%s: ele pediu, vai direto", (b, p) => { expect(clica(b, p)).toBe(""); });
  it.each([["Enviar", "manda oi pra Ana"], ["Comprar agora", "compra o jogo"], ["Excluir", "apaga a foto"], ["Instalar e comprar", "instala o jogo"], ["Instalar", "abre o site do jogo"], ["Aceitar", "não aceita os cookies"], ["Permitir e enviar", "permite o microfone"]])("%s: pergunta", (b, p) => { expect(clica(b, p)).not.toBe(""); });
  it("nome sem nada disso não é caso daqui", () => { expect(pediuIsso("Salvar", "salva o texto")).toBe(false); });
});
it("no fim a voz fala só o começo, sem cortar frase; curto sai inteiro", () => {
  expect(vozCurta("Pronto, abri o histórico.")).toBe("Pronto, abri o histórico.");
  const v = vozCurta(`Mudei a velocidade do mouse para 6.5 no painel. ${"Também vi outras opções nesta tela. ".repeat(8)}`);
  expect(v).toMatch(/^Mudei a velocidade do mouse para 6\.5 no painel\. Também/); expect(v.length).toBeLessThanOrEqual(170); expect(v.endsWith(".")).toBe(true);
});

describe("Lume: a reclamação antes do pedido não é um passo", () => {
  it.each([
    ["meu pc demora um século pra ligar, tira o que abre junto", "meu pc demora um século pra ligar", ["tira o que abre junto"]],
    ["o jogo tá travando, abre o gerenciador e vê quem tá comendo memória", "o jogo tá travando", ["abre o gerenciador", "vê quem tá comendo memória"]],
    ["a tela tá escura, aumenta o brilho", "a tela tá escura", ["aumenta o brilho"]],
  ])("%s", (t, contou, partes) => { const r = dividir(t); expect(r.contou).toBe(contou); expect(r.partes).toEqual(partes); });
  it("sem reclamação, ou com ela sozinha, nada muda", () => {
    for (const t of ["abre o chrome, pesquisa gatos", "minha internet tá caindo toda hora, conserta", "escreve: a tela tá escura, aumenta o brilho", "não envia, só salva"]) expect(dividir(t).contou, t).toBeUndefined();
  });
});
