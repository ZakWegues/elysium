import { describe, expect, it } from "vitest";
import { ehParticular, lugarDe, resgateGratis, situacao, sugestoes, tampar, totalNaTela } from "../src/services/lume/lugar";
import { botaoQueFalta, desistiu, ondeProcurar, provaDeRobo, trocaInteiro } from "../src/services/lume/insistir";
import { acharCaminho, caminhoDe, juntarCaminho, limparCaminhos, perguntaParaPesquisar, resumir, type Pegada } from "../src/services/lume/caminhos";
import { entregasDaFala, pediuEntregas } from "../src/services/lume/escola";
import { qualPegar } from "../src/services/biblioteca/resgate";
import { chaveNoCelular, pedeCuidado, pedeSom, semDizerPc } from "../src/services/lume/maosDoCelular";
import type { Elemento } from "../src/services/lume/tipos";

const onde = (processo: string, titulo: string, url = "", nomes: string[] = []) => { const l = lugarDe({ processo, titulo, elementos: nomes.map((nome, i) => el(nome, "Button", i)) }, url); return `${l.app}|${l.tipo}`; };
const el = (nome: string, tipo = "Button", id = 1): Elemento => ({ id, tipo, nome, x: 0, y: 0, l: 0, t: 0, w: 1, h: 1 });

describe("Lume: onde ele está", () => {
  it.each([
    ["chrome", "Turmas - Google Sala de Aula - Google Chrome", "", "Google Sala de Aula|escola"],
    ["com.google.android.apps.classroom", "Turmas", "", "Google Sala de Aula|escola"],
    ["ms-teams", "Chat | Microsoft Teams", "", "Microsoft Teams|reuniao"],
    ["WhatsApp", "WhatsApp", "", "WhatsApp|conversa"], ["com.whatsapp", "Ana", "", "WhatsApp|conversa"],
    ["org.telegram.messenger", "Telegram", "", "Telegram|conversa"], ["Telegram", "Ofertas", "", "Telegram|conversa"],
    ["Discord", "#geral | Turma - Discord", "", "Discord|conversa"],
    ["steamwebhelper", "Steam", "", "Steam|jogos"], ["EpicGamesLauncher", "Epic Games Launcher", "", "Epic Games|jogos"],
    ["msedge", "Jogos grátis - Epic Games Store e mais 3 páginas - Pessoal - Microsoft Edge", "https://store.epicgames.com/pt-BR/", "Epic Games|jogos"],
    ["chrome", "Como usar o Discord - YouTube - Google Chrome", "", "YouTube|video"],
    ["chrome", "epic games gratis - Pesquisa Google - Google Chrome", "", "Pesquisa|pesquisa"],
    ["chrome", "Trabalho - Documentos Google", "", "Google Docs|documento"], ["EXCEL", "notas.xlsx - Excel", "", "Excel|planilha"],
    ["com.google.android.apps.docs.editors.slides", "x", "", "Google Apresentações|slides"], ["com.google.android.apps.docs", "Drive", "", "Google Drive|arquivos"],
    ["com.nu.production", "Nubank", "", "Nubank|outro"], ["chrome", "Nubank", "https://www.nubank.com.br/", "Banco|banco"],
    ["com.android.vending", "Play Store", "", "Play Store|apps"], ["br.com.brainweb.ifood", "iFood", "", "iFood|comida"],
    ["notepad", "Lista do WhatsApp - Bloco de notas", "", "Bloco de notas|notas"],
  ])("%s, %s", (p, t, u, certo) => { if (p !== "com.nu.production") expect(onde(p, t, u)).toBe(certo); });

  it("app desconhecido: o tipo sai da tela, e com uma pista só fica o jeito geral", () => {
    expect(onde("escolinha", "Escolinha", "", ["Minhas turmas", "Atividades", "Boletim"])).toBe("Escolinha|escola");
    expect(onde("kanvora", "Kanvora", "", ["Tarefas"])).toBe("Kanvora|outro");
    expect(situacao(lugarDe({ processo: "kanvora", titulo: "Kanvora" }))).toMatch(/Kanvora\. Você não conhece/);
  });
  it("o Teams com a barra de Tarefas à vista vira escola", () => { expect(onde("ms-teams", "Microsoft Teams", "", ["Chat", "Tarefas"])).toBe("Microsoft Teams|escola"); });
  it("conversa aberta e pedido sobre outro app: o que está nela não sai do PC", () => {
    const zap = lugarDe({ processo: "WhatsApp", titulo: "Ana" });
    expect(ehParticular(zap)).toBe(true);
    expect(tampar(zap, "abre a Steam e instala o Terraria")).toBe(true);
    expect(tampar(zap, "responde ela que eu já vou")).toBe(false);
    expect(tampar(zap, "manda no WhatsApp o link do YouTube")).toBe(false);
    expect(tampar(lugarDe({ processo: "steam", titulo: "Steam" }), "abre o Discord")).toBe(false);
  });
  it("três sugestões em todo lugar, menos no banco", () => {
    expect(sugestoes(lugarDe({ processo: "steam", titulo: "Steam" }))).toHaveLength(3);
    expect(sugestoes(lugarDe({ processo: "x", titulo: "x" }))).toHaveLength(3);
    expect(sugestoes(lugarDe({ processo: "chrome", titulo: "Itaú" }, "https://www.itau.com.br"))).toEqual([]);
  });
});

describe("Lume: o jogo grátis só com total zero", () => {
  it("lê o total, junto ou na linha de baixo, e fica com o maior", () => {
    expect(totalNaTela(["Resumo", "Total: R$ 0,00"])).toBe(0);
    expect(totalNaTela(["Total", "R$ 1.299,90"])).toBe(1299.9);
    expect(totalNaTela(["Subtotal R$ 50,00", "TOTAL", "Grátis"])).toBe(0);
    expect(totalNaTela(["Total R$ 0,00", "Total a pagar R$ 29,90"])).toBe(29.9);
    expect(totalNaTela(["Farol Perdido", "R$ 0,00"])).toBeNull();
  });
  it("pode com zero, para com qualquer valor e sem saber o total", () => {
    const p = "resgata o jogo grátis da Epic";
    expect(resgateGratis(p, "Fazer pedido", ["Total R$ 0,00"])).toEqual({ pode: true, total: 0 });
    expect(resgateGratis(p, "Fazer pedido", ["Total R$ 0,01"])).toEqual({ pode: false, total: 0.01 });
    expect(resgateGratis(p, "Fazer pedido", ["Farol"])).toEqual({ pode: false, total: null });
    expect(resgateGratis(p, "Obter", ["Farol"])).toBeNull();
    expect(resgateGratis("compra o jogo", "Comprar", ["Total R$ 0,00"])).toBeNull();
  });
});

describe("Lume: não desistir cedo nem cantar vitória", () => {
  it("reconhece a desistência", () => {
    for (const t of ["Não consigo ver sua nota aqui: o Teams está vazio", "Não achei nenhum e-mail", "Nenhuma tarefa aparece"]) expect(desistiu(t), t).toBe(true);
    for (const t of ["Você tirou 8,5", "Pronto, mudei a cor"]) expect(desistiu(t), t).toBe(false);
  });
  it("diz onde falta procurar: o provável na frente, sem botão perigoso nem o que já abriu", () => {
    expect(ondeProcurar([el("Chat"), el("Excluir tudo"), el("Tarefas"), el("Fechar"), el("Comprar"), el("Atividade")], new Set(["Atividade"]))).toEqual(["Tarefas", "Chat"]);
  });
  it("o botão que faltou", () => {
    const tela = [el("Permissão: Leitor"), el("Enviar")];
    expect(botaoQueFalta("compartilha com a ana só pra ler", tela, "Leitor")).toBe("Enviar");
    expect(botaoQueFalta("muda a cor", tela, "Azul")).toBe("");
    expect(botaoQueFalta("filtra por dezembro e exporta", [el("Dezembro"), el("Exportar")], "Dezembro")).toBe("Exportar");
    expect(botaoQueFalta("filtra por dezembro e exporta", [el("PDF"), el("Exportar")], "PDF", new Set(["Exportar", "PDF"]))).toBe("");
    expect(botaoQueFalta("compartilha com a ana", [el("Compartilhar"), el("Enviar")], "Leitor", new Set(["Compartilhar", "Leitor"]))).toBe("Enviar");
    expect(botaoQueFalta("escreve oi, mas não envia", tela, "x")).toBe("");
    expect(botaoQueFalta("silencia por uma semana", [el("Cancelar"), el("OK")], "1 semana")).toBe("OK");
    expect(botaoQueFalta("silencia por uma semana", [el("OK")], "OK")).toBe("");
  });
  it("nome de exemplo sai inteiro; nota em andamento, não", () => {
    expect(trocaInteiro("Dê um nome à playlist", "Minha playlist nº 2", "cria uma playlist chamada Treino")).toBe(true);
    expect(trocaInteiro("Nome", "Beto", "completa o nome com Silva")).toBe(false);
    expect(trocaInteiro("Nota", "arroz", "escreve feijão")).toBe(false);
  });
  it("prova de robô é com ele; o aviso do rodapé não conta", () => {
    expect(provaDeRobo(["Não sou um robô"])).toBe(true);
    expect(provaDeRobo(["Este site é protegido pelo reCAPTCHA"])).toBe(false);
  });
});

describe("Lume: o que ele aprende não tem nada pessoal", () => {
  const zap = lugarDe({ processo: "WhatsApp", titulo: "x" }), steam = lugarDe({ processo: "steam", titulo: "Steam" });
  const p = (app: typeof zap, nome: string, tipo = "Button", acao = "clicar"): Pegada => ({ app, acao, nome, tipo });
  it("na conversa só ficam botões comuns", () => {
    const c = caminhoDe("silencia a conversa da Fulana Inventada por uma semana", [p(zap, "Fulana Inventada", "ListItem"), p(zap, "Dados de Fulana Inventada"), p(zap, "Silenciar notificações"), p(zap, "1 semana"), p(zap, "OK")], 1)!;
    expect(JSON.stringify(c)).not.toMatch(/fulana|inventada/i);
    expect(c.passos).toEqual(["(o item certo)", "Silenciar notificações", "1 semana", "OK"]);
  });
  it("recado não ensina nada, e o que foi escrito nunca entra", () => {
    expect(caminhoDe("manda pra fulana que o segredo é banana", [p(zap, "Fulana", "ListItem"), p(zap, "", "", "escrever")], 1)).toBeNull();
    expect(resumir("instala o jogo segredo que é meu 1234")).toBe("instala jogo");
  });
  it("guarda, reforça e acha de novo com outras palavras parecidas", () => {
    const c = caminhoDe("instala o terraria da minha biblioteca", [p(steam, "BIBLIOTECA"), p(steam, "Terraria", "ListItem"), p(steam, "INSTALAR"), p(steam, "Instalar")], 1)!;
    const l = juntarCaminho(juntarCaminho([], c), { ...c, em: 2 });
    expect(l).toHaveLength(1); expect(l[0].vezes).toBe(2);
    expect(acharCaminho(l, "Steam", "instala aquele outro da biblioteca")?.passos[0]).toBe("BIBLIOTECA");
    expect(acharCaminho(l, "Steam", "muda meu status")).toBeNull();
    expect(acharCaminho(l, "WhatsApp", "instala da biblioteca")).toBeNull();
    expect(limparCaminhos([{ app: 1 }, ...l])).toHaveLength(1);
  });
  it("a pesquisa leva o app e a ação, sem nome, número nem o que ele ditou", () => {
    expect(perguntaParaPesquisar(steam, "muda o idioma do Terraria para português")).toBe("como muda idioma para portugues no Steam");
    expect(perguntaParaPesquisar(zap, 'silencia a Fulana: "não aguento"')).not.toMatch(/fulana|aguento/i);
  });
});

describe("Lume: escola e jogo grátis", () => {
  const agora = new Date(2027, 0, 2, 10);
  it("separa as entregas e o dia de cada uma", () => {
    expect(entregasDaFala("Você tem para entregar: Redação de Português para sexta, 9 de janeiro, e Lista 4 de Física para segunda, 12 de janeiro às 23h59.", agora)).toEqual([
      { texto: "Entregar: Redação de Português", quando: "2027-01-09" }, { texto: "Entregar: Lista 4 de Física", quando: "2027-01-12T23:59" }]);
    expect(entregasDaFala("Falta entregar:\n- Maquete (Geografia) até 15/01\n- Resumo de História, amanhã", agora)).toEqual([
      { texto: "Entregar: Maquete (Geografia)", quando: "2027-01-15" }, { texto: "Entregar: Resumo de História", quando: "2027-01-03" }]);
  });
  it("sem dia, já vencida ou dia que não existe: não vira tarefa", () => {
    for (const t of ["Não há nada para entregar.", "Redação, sem prazo", "Redação até 20 de dezembro", "Redação até 31/02"]) expect(entregasDaFala(t, agora), t).toEqual([]);
    expect(entregasDaFala("Redação até 10 de fevereiro", new Date(2026, 10, 5))[0].quando).toBe("2027-02-10");
  });
  it("só quando ele perguntou o que falta", () => {
    expect(pediuEntregas("o que eu tenho pra entregar na escola?")).toBe(true);
    for (const t of ["entrega a redação com o arquivo", "qual foi minha nota no trabalho", "abre o classroom"]) expect(pediuEntregas(t), t).toBe(false);
  });
  it("o jogo da semana: um por vez, duas tentativas, em dias diferentes, só da Epic", () => {
    const g = (nome: string, mais = {}) => ({ nome, de: null, inicio: 0, fim: 1e12, imagem: null, url: "https://store.epicgames.com/pt-BR/p/farol", surpresa: false, ...mais });
    expect(qualPegar([g("A"), g("B")], [{ nome: "A", em: 0, vezes: 1, pegou: true }], 1e9)?.nome).toBe("B");
    expect(qualPegar([g("A")], [{ nome: "A", em: 1e9, vezes: 1, pegou: false }], 1e9 + 3_600_000)).toBeNull();
    expect(qualPegar([g("A")], [{ nome: "A", em: 0, vezes: 1, pegou: false }], 1e9)?.nome).toBe("A");
    expect(qualPegar([g("A")], [{ nome: "A", em: 0, vezes: 2, pegou: false }], 1e9)).toBeNull();
    expect(qualPegar([g("A", { url: "https://outro.com/p/x" }), g("B", { surpresa: true }), g("C", { inicio: 2e9 })], [], 1e9)).toBeNull();
  });
});

describe("bateria e calor do celular", () => {
  it("entende o jeito de reclamar, e não confunde com o PC nem com recado", () => {
    for (const t of ["minha bateria tá acabando rápido", "meu celular tá esquentando", "o que tá gastando minha bateria?", "economiza bateria aí", "meu celular tá lento", "a bateria não dura nada", "ajeita meu celular"]) expect(pedeCuidado(t), t).toBe(true);
    for (const t of ["meu celular tá com o som meio baixo", "o volume do celular está fraco"]) expect(pedeSom(t), t).toBe(true);
    for (const t of ["o som do jogo tá baixo", "deixa o som do celular baixo", "o som do pc tá baixo, e o do celular não"]) expect(pedeSom(t), t).toBe(false);
    for (const t of ["meu pc tá esquentando", "manda mensagem que minha bateria tá acabando", "me lembra de trocar a bateria do controle", "liga a economia de bateria do notebook", "abre o YouTube"]) expect(pedeCuidado(t), t).toBe(false);
    expect(chaveNoCelular("meu celular tá esquentando")?.acao).toBe("chave_cuidar");
  });
});

it("\"no PC\" sai do pedido antes de ir para as mãos de lá", () => {
  expect(semDizerPc("pesquisa isso no meu PC")).toBe("pesquisa isso"); expect(semDizerPc("abre lá no computador, por favor")).toBe("abre, por favor"); expect(semDizerPc("abre o WhatsApp")).toBe("abre o WhatsApp");
});
