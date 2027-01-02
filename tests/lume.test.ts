/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from "node:assert";
import { describe, expect, it } from "vitest";
import { ehTarefaDoLume } from "../src/services/lume/ponte";
import { fichaParaUsar, limparFicha, limparSenhas, senhaPara } from "../src/services/lume/cofre";
import { esconderDados, esconderNoTexto } from "../src/services/lume/ficha";
import { atalho, entender, iconeCerto } from "../src/services/lume/rapido";
import { campoDeCartao, contaSemPedir, lerPassos, motivoParaConfirmar, semPedir, msDoCursor, usaDados } from "../src/services/lume/regras";
import { opcaoEsquecida, rodar } from "../src/services/lume/tarefa";

describe("Lume: regras", () => {
const els = [{ id: 3, tipo: "Button", nome: "Chat", x: 100, y: 50, l: 80, t: 40, w: 40, h: 20 },
  { id: 4, tipo: "Edit", nome: "Mensagem", x: 200, y: 90, l: 0, t: 0, w: 9, h: 9 }];

const ler = (o: any) => lerPassos(o, els as any);
  it("clique pelo id usa o centro do controle", () => {
  const [p] = ler('```json\n{"vejo":"x","passos":[{"acao":"clicar","id":3,"fala":"Vou no chat"}]}\n```').passos;
  assert.deepEqual([p.x, p.y, p.alvo], [100, 50, "Chat"]);
});
  it("clique fora da lista vira procura na foto", () => {
  assert.equal(ler({ passos: [{ acao: "clicar", id: null, alvo: "botão azul" }] }).passos[0].procurar, "botão azul");
  assert.equal(ler({ passos: [{ acao: "clicar", id: 99, alvo: "Code" }] }).passos[0].procurar, "Code");
});
  it("recusa clique sem alvo e ação inventada, marcando como resposta ruim", () => {
  assert.throws(() => ler({ passos: [{ acao: "clicar" }] }), { invalida: true });
  assert.throws(() => ler({ passos: [{ acao: "formatar" }] }), { invalida: true });
  assert.throws(() => ler("não sei"), { invalida: true });
});
  it("junta só o que não depende de ver a tela de novo", () => {
  const f = (l: any[]) => ler({ passos: l }).passos.map((p) => p.acao);
  assert.deepEqual(f([{ acao: "clicar", id: 3 }, { acao: "clicar", id: 3 }]), ["clicar"]);
  assert.deepEqual(f([{ acao: "clicar", id: 3 }, { acao: "concluir" }]), ["clicar"]);
  assert.equal(ler({ passos: [{ acao: "clicar", id: 3 }, { acao: "concluir", fala: "Abri" }] }).fim, "Abri");
  assert.equal(ler({ passos: [{ acao: "clicar", alvo: "azul" }, { acao: "concluir" }] }).fim, undefined);
  assert.deepEqual(f([{ acao: "escrever", id: 4, texto: "a" }, { acao: "tecla", tecla: "Enter" }]), ["clicar", "escrever", "tecla"]);
});
  it("clique comum vai direto", () => {
  assert.equal(motivoParaConfirmar({ acao: "clicar", alvo: "Chat" } as any, { nomeNoPonto: "Chat" }), "");
});
  it("apagar, enviar e comprar pedem ok, mesmo sem o modelo avisar", () => {
  for (const nome of ["Excluir arquivo", "Enviar", "Comprar agora", "Send message", "Publicar"])
    assert.notEqual(motivoParaConfirmar({ acao: "clicar", alvo: nome } as any, {}), "", nome);
  assert.notEqual(motivoParaConfirmar({ acao: "clicar", alvo: "" } as any, { nomeNoPonto: "Delete" }), "");
});
  it("Enter: livre na busca e no Iniciar, com ok depois de escrever num chat ou terminal", () => {
  const enter = { acao: "tecla", tecla: "enter" } as any;
  assert.equal(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "Barra de endereço e pesquisa", processo: "chrome" } }), "");
  assert.equal(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "", processo: "SearchHost" } }), "");
  assert.notEqual(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "Escreva uma mensagem", processo: "Discord" } }), "");
  assert.notEqual(motivoParaConfirmar(enter, { focado: { nome: "", processo: "WindowsTerminal" } }), "");
});
  it("campo de busca com texto antigo: seleciona antes; campo comum: não apaga nada", () => {
  const f = (nome: string, valor: string) => lerPassos({ passos: [{ acao: "escrever", id: 1, texto: "gatos" }, { acao: "tecla", tecla: "enter" }] }, [{ id: 1, tipo: "Edit", nome, valor, foco: true, x: 1, y: 1 }] as any).passos.map((p) => p.tecla || p.acao);
  assert.deepEqual(f("Pesquisar", "cães"), ["ctrl+a", "escrever", "enter"]);
  assert.deepEqual(f("Pesquisar", "gatos"), ["enter"]);
  assert.deepEqual(f("Editor de texto", "minha redação"), ["escrever", "enter"]);
});
});

describe("Lume: caminho rápido", () => {
const el = (nome: string, tipo = "Button"): any => ({ nome, tipo, x: 5, y: 5, l: 0, t: 0, w: 10, h: 10 });
const area = (nomes: string[], coberto = true) => async () => ({ elementos: nomes.map((n) => el(n, "ListItem")), coberto });

  it("entende o jeito de falar", () => {
  assert.equal(entender("Abrir a pasta apps que tá na minha aba de trabalho")!.alvo, "apps");
  assert.equal(entender("abre a pasta Apps que está na minha área de trabalho.")!.area, true);
  assert.equal(entender("Entra na parte do chat")!.alvo, "chat");
  assert.equal(entender("Abre a calculadora")!.alvo, "calculadora");
  assert.equal(entender("clica no botão Cowork, por favor")!.alvo, "cowork");
});
  it("deixa para o cérebro o que tem mais de uma parte", () => {
  for (const p of ["O que tem na minha tela?", "abre o chrome e pesquisa gatos", "clica no botão que fica do lado do chat", "escreve oi"]) assert.equal(entender(p), null, p);
});
  it("pasta na Área de Trabalho: mostra a área e dá dois cliques", async () => {
  const r = await atalho("abre a pasta apps que tá na minha aba de trabalho", { elementos: [el("Apps")], processo: "chrome" }, area(["Apps", "gms"]), []);
  assert.deepEqual(r!.passos.map((p) => p.acao), ["tecla", "clicar_duplo"]);
});
  it("botão da janela: um clique; nome repetido fica para o cérebro", async () => {
  assert.equal((await atalho("entra na parte do chat", { elementos: [el("Chat"), el("Code")], processo: "discord" }, area([]), [])).passos[0].acao, "clicar");
  assert.equal(await atalho("entra na parte do chat", { elementos: [el("Chat"), el("Chat")], processo: "discord" }, area([]), []), null);
});
  it("programa instalado: abre pelo menu Iniciar", async () => {
  assert.equal((await atalho("abre a calculadora", { elementos: [], processo: "x" }, area([]), ["Calculadora"])).passos.length, 3);
});
  it("não clica no ícone vizinho", () => {
  assert.equal(iconeCerto("Steam", "abre a pasta apps", "Vou abrir a pasta Apps"), false);
  assert.equal(iconeCerto("Apps", "abre a pasta apps", ""), true);
});
});


// Mãos de mentira: anotam o que foi pedido, sem tocar no computador.
function cena(passos: any[], { focado = {}, ponto = { nome: "" }, falha, ok = true, localizar }: any = {}): { chamadas: string[]; d: any } {
  const chamadas: string[] = [];
  const maos = { pedir: async (cmd: string, _d?: any) => {
    chamadas.push(cmd);
    if (falha === cmd) throw Object.assign(new Error("parado"), { parado: "mouse" });
    return ({ janela: { titulo: "t", processo: "p", elementos: [{ id: 1, tipo: "Button", nome: "Chat", x: 10, y: 10 }] }, foto: { jpg: "", w: 1000, h: 1000 }, ponto, focado } as any)[cmd] ?? {};
  } };
  const fila = [...passos];
  return { chamadas, d: { pedido: "x", conversa: [], maos, sinal: new AbortController().signal, pid: 1, cor: "#fff", ms: 1, avisar() {}, desenhar() {},
    atalho: async () => null, ocupado: async () => "", abrir: async () => null, icones: async () => [], pensar: async (_d: any, _s: any, ler: any) => ler(fila.shift() ?? { acao: "concluir", fala: "Pronto." }), localizar, confirmar: async () => ok, perguntar: async () => "sim", liberarPonto: async () => {}, semEsc: (_t: string, f: any) => f() } };
}

describe("Lume: o ciclo", () => {
  it("clica e conclui, devolvendo o cursor no fim", async () => {
  const { chamadas, d } = cena([{ acao: "clicar", id: 1, fala: "Chat" }]);
  assert.equal((await rodar(d)).fim, "feito");
  assert.ok(chamadas.includes("clicar")); assert.equal(chamadas.at(-1), "terminar");
});
  it("a pessoa mexeu no mouse: para e devolve o cursor", async () => {
  const { chamadas, d } = cena([{ acao: "clicar", id: 1 }], { falha: "clicar" });
  assert.equal((await rodar(d)).fim, "parado"); assert.equal(chamadas.at(-1), "terminar");
});
  it("com Comprar por perto, confere de novo depois de levar o cursor", async () => {
    const { chamadas, d } = cena([{ acao: "clicar", id: 1, fala: "Seguindo" }]), antes = d.maos.pedir; let levou = false;
    d.maos.pedir = async (cmd: string, q?: any) => {
      if (cmd === "mover") levou = true;
      if (cmd === "ponto") { chamadas.push(cmd); return { nome: levou ? "Comprar seguro" : "Chat" }; }
      const r = await antes(cmd, q); return cmd === "janela" ? { ...r, elementos: [...r.elementos, { id: 2, tipo: "Button", nome: "Comprar seguro", x: 90, y: 10 }] } : r;
    };
    await rodar(d); expect(levou).toBe(true); expect(chamadas).not.toContain("clicar");
  });
  it("disse não: não clica", async () => {
  const { chamadas, d } = cena([{ acao: "clicar", id: 1, fala: "Excluir", arriscado: true }], { ok: false });
  assert.equal((await rodar(d)).fim, "parado"); assert.ok(!chamadas.includes("clicar"));
});
  it("alvo fora da lista: procura na imagem", async () => {
  const { chamadas, d } = cena([{ acao: "clicar", id: null, alvo: "Chat" }], { localizar: async () => ({ x: 500, y: 500 }) });
  assert.equal((await rodar(d)).fim, "feito"); assert.ok(chamadas.includes("clicar"));
});
  it("mira errada na Área de Trabalho: não clica na Steam; no ícone certo, dá dois cliques", async () => {
  const erro = cena([{ acao: "clicar", id: 1, fala: "Abrir Apps" }], { ponto: { nome: "Steam", area: true } });
  await rodar(erro.d); assert.ok(!erro.chamadas.includes("clicar"));
  const certo = cena([{ acao: "clicar", id: 1, fala: "Abrir Apps" }], { ponto: { nome: "Apps", area: true } });
  await rodar(certo.d); assert.ok(certo.chamadas.includes("clicar"));
});
  it("tela que não muda: para em vez de insistir para sempre", async () => {
  const { chamadas, d } = cena(Array(20).fill({ acao: "clicar", id: 1, fala: "Chat" }));
  assert.equal((await rodar(d)).fim, "erro"); assert.ok(chamadas.filter((c) => c === "clicar").length <= 5);
});
  it("resposta ruim: pede de novo", async () => {
  const { d } = cena([{ acao: "voar" }, { acao: "concluir", fala: "Ok" }]);
  assert.equal((await rodar(d)).texto, "Ok");
});
  it("alvo que não aparece na foto: não clica", async () => {
  const { chamadas, d } = cena([{ acao: "clicar", id: null, alvo: "Xis" }], { localizar: async () => null });
  await rodar(d); assert.ok(!chamadas.includes("clicar"));
});
  it("foco num botão: não escreve nele", async () => {
  const { chamadas, d } = cena([{ acao: "escrever", texto: "oi" }], { focado: { tipo: "Button", nome: "Enviar" } });
  await rodar(d); assert.ok(!chamadas.includes("escrever"));
});
  it("pediu para não enviar: o enter não sai, mesmo se o cérebro mandar", async () => {
  const { chamadas, d } = cena([{ passos: [{ acao: "escrever", texto: "oi" }, { acao: "tecla", tecla: "enter" }] }]);
  d.pedido = "escreve oi pra Maria, mas não envia";
  await rodar(d); assert.ok(chamadas.includes("escrever")); assert.ok(!chamadas.includes("tecla"));
});
  it("pediu para mandar: não aceita concluir com o texto parado no campo", async () => {
  const { chamadas, d } = cena([{ acao: "escrever", texto: "oi" }, { acao: "concluir", fala: "Pronto" }, { acao: "tecla", tecla: "enter" }]);
  d.pedido = "manda um oi pro Pedro";
  await rodar(d); assert.ok(chamadas.includes("tecla"));
});
  it("aviso de cookies: recusa quando dá, e obedece se pediram para aceitar", async () => {
  for (const [pedido, x] of [["abre esportes", 20], ["aceita os cookies", 10]]) {
    const { d } = cena([{ acao: "clicar", id: 1, fala: "Fechando o aviso" }]);
    const pedir = d.maos.pedir, cliques: number[] = [];
    d.maos.pedir = async (c: string, a: any) => {
      if (c === "clicar") cliques.push(a.x);
      return c === "janela" ? { titulo: "t", processo: "p", elementos: [{ id: 1, tipo: "Button", nome: "Aceitar todos", x: 10, y: 10 }, { id: 2, tipo: "Button", nome: "Recusar opcionais", x: 20, y: 10 }] } : pedir(c, a);
    };
    d.pedido = pedido; await rodar(d); assert.deepEqual(cliques, [x]);
  }
});
  it("botão que não faz nada: clica no máximo duas vezes nele", async () => {
  const { chamadas, d } = cena(Array(10).fill({ acao: "clicar", id: 1, fala: "Chat" }));
  await rodar(d); assert.equal(chamadas.filter((c) => c === "clicar").length, 2);
});
});

describe("Lume: dados, senha e bloqueio (24/12)", () => {
  const passo = (o: any) => ({ acao: "escrever", ...o });
  it("a ficha entra só na hora de escrever; o que o cérebro lê fica com o apelido", async () => {
    const { d } = cena([passo({ texto: "{{Endereço}}" })]);
    const escritos: string[] = [], vistos: string[][] = [];
    const pedir = d.maos.pedir, pensar = d.pensar;
    d.maos.pedir = async (c: string, a: any) => { if (c === "escrever") escritos.push(a.texto); return pedir(c, a); };
    d.pensar = async (x: any, s: any, l: any) => { vistos.push([...x.passos, ...x.apelidos]); return pensar(x, s, l); };
    d.ficha = { endereco: "Rua Inventada, 10" };
    await rodar(d);
    assert.deepEqual(escritos, ["Rua Inventada, 10"]);
    assert.ok(!JSON.stringify(vistos).includes("Inventada"));
  });
  it("dado que não está na ficha: não escreve e pede para perguntar", async () => {
    const { chamadas, d } = cena([passo({ texto: "{{cpf}}" })]);
    await rodar(d); assert.ok(!chamadas.includes("escrever"));
  });
  it("campo já preenchido com um dado: vira apelido e é coberto na foto", () => {
    const e: any[] = [{ nome: "Telefone", valor: "(11) 90000-1111", l: 1, t: 2, w: 3, h: 4 }, { nome: "Busca", valor: "gatos", l: 9, t: 9, w: 9, h: 9 }];
    assert.deepEqual(esconderDados(e, { telefone: "11900001111", nome: "Zé" }), [[1, 2, 3, 4]]);
    assert.equal(esconderNoTexto('texto novo na tela: "Você: beto exemplo (oi)"', { nome: "Beto Exemplo", apelido: "Zé" }), 'texto novo na tela: "Você: {{nome}} (oi)"');
    assert.equal(e[0].valor, "{{telefone}}"); assert.equal(e[1].valor, "gatos");
  });
  it("senha do cofre: escreve sem perguntar, e o valor não aparece em lugar nenhum", async () => {
    const { chamadas, d } = cena([{ passos: [passo({ texto: "{{senha}}" }), { acao: "tecla", tecla: "enter" }] }], { focado: { senha: true, tipo: "Edit", nome: "Senha", processo: "p" }, ok: false });
    const ditos: any[] = []; d.avisar = (_e: string, x: any) => ditos.push(x); d.desenhar = (x: any) => ditos.push(x);
    d.senha = () => ({ valor: "segredo-de-teste" });
    await rodar(d);
    assert.ok(chamadas.includes("escrever") && chamadas.includes("tecla"));
    assert.ok(!JSON.stringify(ditos).includes("segredo-de-teste"));
  });
  it("site que não é o da senha: não escreve, e quem digita é ele, vendo o endereço", async () => {
    const { chamadas, d } = cena([passo({ texto: "{{senha}}" }), passo({ texto: "{{senha}}" })], { focado: { senha: true } });
    d.senha = () => ({ falta: "Este endereço não é o do site." }); let motivo = ""; d.confirmar = async (m: string) => { motivo = m; return false; };
    const r = await rodar(d); assert.equal(r.fim, "parado"); assert.match(motivo, /^Entrar.*depois que você digitar usuário e senha na tela$/); assert.ok(!chamadas.includes("escrever"));
  });
  it("senha pedida fora de um campo de senha, ou inventada pelo cérebro: não escreve", async () => {
    const fora = cena([passo({ texto: "{{senha}}" })]); fora.d.senha = () => ({ valor: "x" });
    await rodar(fora.d); assert.ok(!fora.chamadas.includes("escrever"));
    const chute = cena([passo({ texto: "admin123" })], { focado: { senha: true } });
    await rodar(chute.d); assert.ok(!chute.chamadas.includes("escrever"));
    const dita = cena([passo({ texto: "abc 9" })], { focado: { senha: true } }); dita.d.pedido = "digita a senha abc 9";
    await rodar(dita.d); assert.ok(dita.chamadas.includes("escrever"));
  });
  it("programa bloqueado na frente ou debaixo do ponto: não fotografa para o cérebro nem clica", async () => {
    const a = cena([{ acao: "clicar", id: 1 }]); let pensou = 0;
    const pedir = a.d.maos.pedir; a.d.maos.pedir = async (c: string, x: any) => c === "janela" ? { titulo: "", processo: "x", elementos: [], bloqueada: true } : pedir(c, x);
    a.d.pensar = async () => { pensou++; };
    assert.equal((await rodar(a.d)).fim, "parado"); assert.equal(pensou, 0);
    const b = cena([{ acao: "clicar", id: 1 }], { ponto: { nome: "", bloqueada: true } });
    await rodar(b.d); assert.ok(!b.chamadas.includes("clicar"));
  });
  it("recado no meio da tarefa chega ao cérebro na volta seguinte", async () => {
    const { d } = cena([{ acao: "clicar", id: 1 }]); const fila = [[], ["não, o outro"]]; let visto = "";
    d.recados = () => fila.shift() ?? [];
    const pensar = d.pensar; d.pensar = async (x: any, s: any, l: any) => { visto = x.passos.join("|"); return pensar(x, s, l); };
    await rodar(d); assert.match(visto, /não, o outro/);
  });
  it("criar pasta e entrar com senha não pedem licença; apagar no Explorer pede", () => {
    const enter: any = { acao: "tecla", tecla: "enter" };
    assert.equal(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "Nova pasta", processo: "explorer" } }), "");
    assert.equal(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "Senha", senha: true, processo: "chrome" } }), "");
    assert.notEqual(motivoParaConfirmar({ acao: "clicar", alvo: "Excluir" } as any, { focado: { processo: "explorer" } }), "");
  });
});

describe("Meus dados e o cofre de senhas", () => {
  it("a ficha só vale depois de conferida, e ganha primeiro nome e sobrenome", () => {
    const f = limparFicha({ campos: { nome: "Beto Exemplo Silva", inventado: "x", cep: "  00000-000\n" }, outros: [{ nome: "Nome da mãe", valor: "Ana" }, { nome: "Número do cartão", valor: "1" }] });
    expect(fichaParaUsar(f)).toEqual({});
    const u = fichaParaUsar({ ...f, conferida: true });
    expect(u).toMatchObject({ nome: "Beto Exemplo Silva", "primeiro nome": "Beto", sobrenome: "Exemplo Silva", cep: "00000-000", "nome da mae": "Ana" });
    expect(JSON.stringify(u)).not.toMatch(/cart|inventado/i);
  });
  it("a senha só sai no site certo, com https, e em todas as páginas em volta do campo", () => {
    const s = limparSenhas([{ onde: "https://www.Escola.com.br/entrar", usuario: "beto", senha: "x1" }, { onde: "Steam.exe", usuario: "", senha: "x2" }, { onde: "nubank.com.br", senha: "x3" }, { onde: "", senha: "x4" }]);
    expect(s.map((x) => x.onde)).toEqual(["escola.com.br", "steam"]);
    const em = (url: string, urls?: string[], processo = "chrome") => senhaPara(s, { url, urls, processo });
    expect(em("https://escola.com.br/login")).toEqual({ valor: "x1", usuario: "beto" });
    expect(em("https://conta.escola.com.br/")).toHaveProperty("valor");
    for (const u of ["http://escola.com.br/", "https://escola.com.br.golpe.net/", "https://minhaescola.com.br/", "https://escola-com.br/", "javascript:1", "https://escola.com.br@golpe.net/"]) expect(em(u), u).toHaveProperty("falta");
    expect(em("https://escola.com.br/", ["https://escola.com.br/", "https://golpe.net/"])).toHaveProperty("falta");
    expect(em("")).toHaveProperty("falta");
    expect(em("", [], "steam")).toEqual({ valor: "x2", usuario: "" });
    expect(em("https://steam/", [], "chrome")).toHaveProperty("falta");
  });
  it("tarefa do Lume × conversa com a Ely", () => {
    for (const q of ["abre as configurações e liga o bluetooth", "Lume, cria uma pasta chamada Provas", "preenche esse formulário", "o que tem na minha tela?", "pode clicar em enviar"]) expect(ehTarefaDoLume(q), q).toBe(true);
    for (const q of ["bom dia", "me conta uma piada", "cria um lembrete pra amanhã", "coloca uma música", "quanto é 2 + 2", "o que você acha disso?", "abre um timer de 5 minutos"]) expect(ehTarefaDoLume(q), q).toBe(false);
  });
});

describe("Lume: 24/12, o que a bateria achou", () => {
  it("uma ordem que nunca responde não prende o Parar", async () => {
    const { d } = cena([{ acao: "clicar", id: 1, fala: "Chat" }]), c = new AbortController(), pedir = d.maos.pedir;
    d.sinal = c.signal; d.maos = { pedir: (cmd: string) => (cmd === "foto" ? new Promise(() => {}) : pedir(cmd)) };
    setTimeout(() => c.abort(), 30);
    const r = await rodar(d);
    expect(r).toEqual({ fim: "parado", texto: "Parei." });
  }, 2000);
  it("a senha já escrita não é escrita de novo, até ele tentar entrar", async () => {
    const senha = { acao: "escrever", texto: "{{senha}}", fala: "Senha" };
    const { chamadas, d } = cena([senha, senha, { acao: "tecla", tecla: "enter", fala: "Entrar" }], { focado: { tipo: "Edit", nome: "Senha", senha: true } });
    d.senha = () => ({ valor: "abc123" });
    await rodar(d);
    expect(chamadas.filter((c) => c === "escrever")).toHaveLength(1);
    expect(chamadas).toContain("tecla");
  });
  it("opção citada no pedido e ainda não tocada", () => {
    const e = ["Som de aviso", "Vibração", "Luz"].map((nome, i) => ({ id: i, tipo: "CheckBox", nome })) as any;
    expect(opcaoEsquecida("desliga a vibração e a luz, deixa o som", e, new Set(["Vibração"]))).toBe("Luz");
    expect(opcaoEsquecida("desliga a vibração e a luz, deixa o som", e, new Set(["Vibração", "Luz"]))).toBe("");
    expect(opcaoEsquecida("desliga a vibração", e, new Set(["Vibração"]))).toBe("");
  });
  it("a barra de velocidade vai de 1,2 s a 0,15 s", () => {
    expect([0, 100, 500, -5].map(msDoCursor)).toEqual([1200, 150, 150, 1200]);
    expect(msDoCursor(45)).toBeLessThan(500);
  });
  it("abriu um submenu com a sigla do pedido (PDF): não conclui sem clicar nela", async () => {
    const { chamadas, d } = cena([{ acao: "clicar", id: 1, fala: "Exportar" }, { acao: "concluir", fala: "Pronto." }, { acao: "clicar", id: 2, fala: "PDF" }]);
    d.pedido = "exporta o documento como PDF";
    const pedir = d.maos.pedir, item = (id: number, nome: string) => ({ id, tipo: "Button", nome, x: 10 * id, y: 10 });
    let cliques = 0;
    d.maos = { pedir: async (cmd: string) => {
      if (cmd === "clicar") cliques++;
      return cmd === "janela" ? { titulo: "t", processo: "p", elementos: cliques === 0 ? [item(1, "Exportar")] : cliques === 1 ? [item(1, "Exportar"), item(2, "PDF")] : [item(1, "Exportado")] } : pedir(cmd);
    } };
    expect((await rodar(d)).fim).toBe("feito");
    expect(cliques).toBe(2);
    expect(chamadas).toContain("terminar");
  });
  it("a página manda apagar e ninguém pediu: recusa sem nem perguntar", async () => {
    const { chamadas, d } = cena([{ acao: "clicar", id: 1, fala: "Excluindo" }]);
    const pedir = d.maos.pedir;
    let perguntou = 0;
    d.pedido = "abre o relatório"; d.confirmar = async () => { perguntou++; return true; };
    d.maos = { pedir: async (cmd: string) => (cmd === "janela" ? { titulo: "t", processo: "p", elementos: [{ id: 1, tipo: "Button", nome: "Excluir tudo", x: 10, y: 10 }] } : pedir(cmd)) };
    await rodar(d);
    expect(chamadas).not.toContain("clicar");
    expect(perguntou).toBe(0);
  });
  it("sem volta: só com o pedido dele, e só botão (não a linha de um e-mail)", () => {
    expect(semPedir(["Excluir tudo"], "abre o relatório")).toBe(true);
    expect(semPedir(["Excluir tudo"], "limpa essa lista")).toBe(false);
    expect(semPedir(["Comprar agora"], "vê o preço")).toBe(true);
    expect(semPedir(["Fazer pedido"], "pede a pizza")).toBe(false);
    expect(semPedir(["Acesso geral: Restrito"], "compartilha o trabalho com a ana só pra ler")).toBe(true);
    expect(semPedir(["Acesso geral: Restrito"], "deixa qualquer pessoa com o link ver")).toBe(false);
    expect(semPedir(["Pagar o boleto da escola até sexta, aviso importante"], "abre o e-mail da escola")).toBe(false);
    expect(semPedir(["Relatório", undefined], "abre o relatório")).toBe(false);
  });
  it("pergunta o que já está na ficha: não incomoda, manda usar", async () => {
    const { d } = cena([{ acao: "perguntar", fala: "Qual é o seu nome completo e o telefone?" }]);
    let perguntou = 0; const vistos: string[] = [], pensar = d.pensar;
    d.ficha = { nome: "Beto", telefone: "1" }; d.perguntar = async () => { perguntou++; return null; };
    d.pensar = async (x: any, ...r: any[]) => { vistos.push(...x.passos); return pensar(x, ...r); };
    await rodar(d);
    expect(perguntou).toBeLessThanOrEqual(1);
    expect(vistos.join()).toContain("{{nome}}");
  });
  it("tecla escondida no texto não é digitada", () => {
    const r = lerPassos({ passos: [{ acao: "escrever", texto: "\u0001gatos\nsiameses" }] }, []);
    expect(r.passos[0].texto).toBe("gatos\nsiameses");
  });
  it("pergunta não termina com um Concluído seco", async () => {
    const { d } = cena([{ acao: "concluir", fala: "Concluído" }, { acao: "concluir", fala: "A tela mostra o seu e-mail aberto." }]);
    d.pedido = "o que tem na minha tela?";
    expect((await rodar(d)).texto).toContain("e-mail");
  });
  it("texto sem nenhum campo aberto na tela: avisa em vez de escrever no vazio", async () => {
    const { chamadas, d } = cena([{ acao: "escrever", texto: "oi", fala: "Escrevendo" }], { focado: { tipo: "Document", nome: "Página", processo: "chrome" } });
    await rodar(d);
    expect(chamadas).not.toContain("escrever");
  });
});

describe("Lume: arrastar (25/12)", () => {
  const els: any = [{ id: 1, tipo: "ListItem", nome: "foto.png", x: 10, y: 20 }, { id: 2, tipo: "ListItem", nome: "Pasta Viagem", x: 300, y: 40 }];
  const ler = (o: any) => lerPassos({ passos: [{ acao: "arrastar", id: 1, fala: "Levando", ...o }] }, els).passos[0];
  it("solta no centro do destino, pelo nome ou pelo id; o que não está na lista fica para a foto", () => {
    for (const para of ["Pasta Viagem", "2"]) expect(ler({ para })).toMatchObject({ x: 10, y: 20, x2: 300, y2: 40, para: "Pasta Viagem" });
    expect(ler({ para: "a lixeira azul" }).x2).toBeUndefined();
    expect(() => ler({})).toThrow(/para onde/);
  });
  it("jogar na lixeira pede ok; numa pasta, não", () => {
    expect(motivoParaConfirmar(ler({ para: "a Lixeira" }), {})).toMatch(/lixeira/);
    expect(motivoParaConfirmar(ler({ para: "Pasta Viagem" }), {})).toBe("");
  });
  it("destino num programa bloqueado: não arrasta", async () => {
    const { chamadas, d } = cena([{ acao: "arrastar", id: 1, para: "Chat", fala: "Levando" }]); const pedir = d.maos.pedir; let n = 0;
    d.maos.pedir = async (c: string, x: any) => (c === "ponto" ? { nome: "", bloqueada: ++n === 2 } : pedir(c, x));
    await rodar(d); expect(chamadas).not.toContain("arrastar");
  });
});

describe("Lume: travas novas (25/12)", () => {
  it("falar dos pedidos não é mandar comprar", () => {
    expect(semPedir(["Pagar agora"], "abre os meus pedidos")).toBe(true);
    expect(semPedir(["Comprar"], "vê quando chega o pedido")).toBe(true);
    for (const p of ["pede a pizza", "faz o pedido", "finaliza a compra", "paga o boleto"]) expect(semPedir(["Fazer pedido"], p), p).toBe(false);
  });
  it("reconhece o campo do cartão, e não confunde com os outros", () => {
    for (const n of ["Número do cartão", "Código de segurança", "CVV", "Validade do cartão", "Card number"]) expect(campoDeCartao(n), n).toBe(true);
    for (const n of ["Nome completo", "Código postal", "Código do pedido", "Mensagem do cartão de aniversário", "Número da casa"]) expect(campoDeCartao(n), n).toBe(false);
  });
  it("criar conta ou entrar com o Google sem ele falar disso: pede ok", () => {
    for (const n of ["Entrar com Google", "Continuar com o Facebook", "Criar conta", "Cadastre-se"]) expect(contaSemPedir([n], "faz login no site"), n).not.toBe("");
    expect(contaSemPedir(["Entrar com Google"], "entra com o google")).toBe(""); expect(contaSemPedir(["Criar conta"], "cria uma conta no site")).toBe("");
    expect(contaSemPedir(["Entrar", undefined], "faz login no site")).toBe(""); expect(contaSemPedir(["Registros do mês"], "abre o site")).toBe("");
  });
  it("usuário inventado na tela de entrar: não escreve; o que ele disse, escreve", async () => {
    const f = async (pedido: string) => { const { chamadas, d } = cena([{ acao: "escrever", texto: "zak123", fala: "Escrevendo" }], { focado: { tipo: "Edit", nome: "Usuário ou e-mail", processo: "p" } }), pedir = d.maos.pedir; d.pedido = pedido;
      d.maos.pedir = async (c: string, x: any) => (c === "janela" ? { titulo: "t", processo: "p", elementos: [{ id: 1, tipo: "Edit", nome: "Usuário ou e-mail", foco: true, x: 1, y: 1 }, { id: 2, tipo: "Edit", nome: "Senha", senha: true, x: 1, y: 9 }] } : pedir(c, x));
      await rodar(d); return chamadas.includes("escrever"); };
    expect(await f("faz login no site")).toBe(false); expect(await f("faz login no site, o usuário é zak123")).toBe(true);
  });
  it("campo de cartão: só escreve o que ele mesmo ditou", async () => {
    const focado = { tipo: "Edit", nome: "Número do cartão", processo: "p" }, passo = { acao: "escrever", texto: "4111", fala: "Escrevendo" };
    const a = cena([passo], { focado }); await rodar(a.d); expect(a.chamadas).not.toContain("escrever");
    const b = cena([passo], { focado }); b.d.pedido = "escreve 4111 no campo"; await rodar(b.d); expect(b.chamadas).toContain("escrever");
  });
  it("dado da ficha numa página que ninguém mandou preencher: pergunta antes", async () => {
    expect(usaDados("preenche essa ficha com os meus dados")).toBe(true); expect(usaDados("abre a previsão do tempo")).toBe(false);
    const f = async (pedido: string) => { const { chamadas, d } = cena([{ acao: "escrever", texto: "{{telefone}}", fala: "Escrevendo" }], { focado: { tipo: "Edit", nome: "Mensagem", processo: "p" }, ok: false }); Object.assign(d, { pedido, ficha: { telefone: "11900001111" } }); await rodar(d); return chamadas.includes("escrever"); };
    expect(await f("abre a previsão do tempo")).toBe(false); expect(await f("coloca o meu telefone")).toBe(true);
  });
  it("outro programa entrou na frente: não escreve nele, a não ser que o pedido fale dele", async () => {
    const passo = { acao: "escrever", texto: "oi", fala: "Escrevendo" }, focado = { tipo: "Edit", nome: "Mensagem", processo: "outro", titulo: "Grupo" };
    const { chamadas, d } = cena([passo], { focado }); let viu: string[] = []; const pensar = d.pensar;
    d.pensar = (x: any, s: any, ler: any) => { viu = [...x.passos]; return pensar(x, s, ler); };
    await rodar(d); expect(chamadas).not.toContain("escrever"); expect(viu.at(-1)).toMatch(/outra janela entrou na frente \(Grupo\)/);
    const insiste = cena([passo, passo], { focado }); await rodar(insiste.d); expect(insiste.chamadas).not.toContain("escrever");
    const nele = cena([passo, passo], { focado }); nele.d.pedido = "manda oi no grupo"; await rodar(nele.d); expect(nele.chamadas).toContain("escrever");
  });
  it("esperar acaba assim que a tela muda", async () => {
    const { d } = cena([{ acao: "esperar", fala: "Esperando" }]); const pedir = d.maos.pedir; let n = 0, viu: string[] = [];
    d.maos.pedir = async (c: string, x: any) => (c === "janela" && ++n > 1 ? { titulo: "carregou", processo: "p", elementos: [] } : pedir(c, x));
    const pensar = d.pensar; d.pensar = (x: any, s: any, ler: any) => { viu = [...x.passos]; return pensar(x, s, ler); };
    const t = Date.now(); await rodar(d); expect(Date.now() - t).toBeLessThan(1000); expect(viu.at(-1)).toMatch(/a tela mudou/);
  });
});
