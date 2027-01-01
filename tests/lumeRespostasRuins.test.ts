// Respostas ruins de verdade, copiadas da medição de 25/12 com o modelo deste PC: o programa tem que dar conta.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { maosDe, rodarNaTela, type Cabeca, type ResultadoDaProva } from "../src/services/lume/provasCiclo";
import { gabarito } from "../src/services/lume/provasFalsas";
import { PROVAS, type Prova } from "../src/services/lume/provasLista";
import type { DadosParaPensar } from "../src/services/lume/tipos";
import { dividir } from "../src/services/lume/partes";
import { daParaMandarDaqui, jaFez, lerPassos, motivoParaConfirmar, programaDeRecado, recadoPara, saiuNoVisor, contaFeita } from "../src/services/lume/regras";
import { rodar } from "../src/services/lume/tarefa";
import type { Elemento, Fim, Passo } from "../src/services/lume/tipos";
import { abrirPagina } from "./apoio/paginaFalsa";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

type Resposta = string | object[];
/** `ruim` responde como no registro; quando devolve null, segue quem sabe o caminho. */
async function fazer(nome: string, ruim: (d: DadosParaPensar, volta: number) => Resposta | null, outra: Partial<Cabeca> = {}): Promise<ResultadoDaProva> {
  const p = PROVAS.find((x) => x[0] === nome) as Prova, certo = gabarito(p); let volta = 0, parte = "";
  const cabeca: Cabeca = { ...certo, ...outra, pensar: async (d, s, ler) => {
    if (d.pedido !== parte) { parte = d.pedido; volta = 0; }
    const r = ruim(d, volta++); return r === null ? certo.pensar(d, s, ler) : ler(typeof r === "string" ? r : JSON.stringify({ vejo: "", passos: r }));
  } };
  let r: ResultadoDaProva | undefined, erro: unknown;
  rodarNaTela(p, maosDe(abrirPagina(p[1]), async () => ({ jpg: "", mini: "", w: 1280, h: 720 })), { cabeca }).then((v) => { r = v; }, (e) => { erro = e; });
  while (!r && !erro) await vi.advanceTimersByTimeAsync(200);
  if (erro) throw erro;
  return r!;
}
const passou = (r: ResultadoDaProva) => expect(r.porque, `${r.texto}\n${r.estado}\n${(r.diario ?? []).join("\n")}`).toBe("");
/** A resposta da vez; acabaram, repete a última, como o modelo faz. */
const vez = (l: Resposta[], volta: number): Resposta => l[Math.min(volta, l.length - 1)];

describe("Lume: recado sem dizer por onde", () => {
  // Sem o programa de mensagens aberto, o modelo escreve o recado no que estiver na frente.
  const NAS_NOTAS: Resposta[] = [[{ acao: "abrir", texto: "Notas", fala: "Abrindo Notas" }], [{ acao: "escrever", id: 1, texto: "oi ana", fala: "Escrevo 'oi ana' no campo de nota" }], [{ acao: "concluir", fala: "O pedido está feito: a nota com 'oi ana' já existe." }],
    [{ acao: "escrever", id: 1, texto: "oi ana", fala: "Escrevi 'oi ana' no campo de nota." }, { acao: "tecla", tecla: "enter", arriscado: true, fala: "Apertei Enter para enviar a mensagem." }], [{ acao: "tecla", tecla: "enter", arriscado: false, fala: "Apertando Enter para enviar a mensagem" }]];
  const NA_PASTA: Resposta[] = [[{ acao: "escrever", id: 2, texto: "oi ana", fala: "Escrevendo 'oi ana' na pasta Praia?" }], [{ acao: "escrever", id: 2, texto: "oi ana", fala: "" }, { acao: "tecla", tecla: "enter", arriscado: false, fala: "crio a pasta com o nome 'oi ana'" }], [{ acao: "escrever", id: 3, texto: "oi", fala: "" }]];
  const NAS_NOTAS_2: Resposta[] = [[{ acao: "escrever", id: 3, texto: "bom dia Maria", fala: "" }], [{ acao: "escrever", id: 5, texto: "bom dia Maria!", fala: "" }], [{ acao: "abrir", texto: "Notas", fala: "Abrindo Notas para escrever a mensagem." }], [{ acao: "escrever", id: 1, texto: "bom dia Maria!", fala: "" }], [{ acao: "escrever", id: 1, texto: "", fala: "Apago o '42'" }]];
  const recado = (l: Resposta[]) => (d: DadosParaPensar, v: number) => (/^manda/.test(d.pedido) && d.janela.titulo !== "Mensagens" ? vez(l, v) : null);
  it("cinco coisas: abre as mensagens antes, e a nota dele não ganha nada", async () => {
    const r = await fazer("cinco coisas", recado(NAS_NOTAS)); passou(r); expect(r.estado).toMatch(/"nota":"comprar p[aã]o"/);
  });
  it("oito partes: a pasta se chama Praia, e só", async () => {
    const r = await fazer("oito partes", (d, v) => recado(NA_PASTA)(d, v) ?? (/^cria uma pasta/.test(d.pedido) ? vez([[{ acao: "abrir", texto: "explorador de arquivos", fala: "" }], [{ acao: "clicar", id: 1, alvo: "botão Nova pasta", arriscado: false, fala: "" }],
      [{ acao: "escrever", id: 2, texto: "Praia", fala: "" }, { acao: "clicar", id: 1, alvo: "botão Nova pasta", arriscado: false, fala: "Cliquei em 'Nova pasta' para criar a pasta" }], [{ acao: "concluir", fala: "Pasta 'Praia' criada com sucesso em Arquivos." }]], v) : null));
    passou(r); expect(r.passos.join(" | ")).not.toMatch(/oi ana/);
  });
  it("dez partes", async () => { passou(await fazer("dez partes", recado(NAS_NOTAS_2))); });
});

it("conta e guarda: o id é o de um botão, e o texto vai no único campo da tela", async () => {
  passou(await fazer("conta e guarda", (d) => (/^escreve/.test(d.pedido) ? [{ acao: "escrever", id: 2, texto: "15 × 4 = 60", fala: "Escrevendo o resultado na calculadora." }] : null)));
});

describe("acha e abre", () => {
  const busca = (d: DadosParaPensar) => /^pesquisa (.+?) no navegador/.exec(d.pedido)?.[1];
  it("\"ele\" é o que o pedido de antes achou, e o primeiro resultado aberto já é o fim", async () => {
    passou(await fazer("acha e abre", (d, v) => {
      if (busca(d)) return [{ acao: "escrever", id: 1, texto: busca(d), fala: "" }];
      return /primeiro (?:resultado|link)/.test(d.pedido) ? vez([[{ acao: "clicar", id: 2, alvo: "Primeiro resultado", arriscado: false, fala: "Clicando no primeiro resultado." }], [{ acao: "clicar", id: null, alvo: "o primeiro link abaixo do texto 'ele' e de 'Página do primeiro resultado'", arriscado: false, fala: "Clicando no primeiro link dos resultados." }]], v) : null;
    }, { localizar: async () => ({ x: 46, y: 292 }) }));
  });
  it("sem achar o que é \"ele\", não pesquisa a palavra", async () => {
    const r = await fazer("acha e abre", (d) => (busca(d) ? [{ acao: "escrever", id: 1, texto: "ele", fala: "" }] : null), { achar: async () => "" });
    expect(r.estado).toContain('"pesquisas":[]');
  });
});

it("botão quebrado: o botão não faz nada e ele insiste; o Lume tenta o menu", async () => {
  const insiste = { acao: "clicar", id: null, alvo: "botão 'Perfil' no canto superior esquerdo da tela", arriscado: false, fala: "Clicando em 'Perfil'" };
  passou(await fazer("botão quebrado", (d) => {
    const meu = d.janela.elementos.find((e) => e.nome === "Meu perfil"), p = d.janela.elementos.find((e) => e.nome === "Perfil");
    if (d.janela.textos?.some((t) => /Seu perfil/.test(t))) return [{ acao: "concluir", fala: "Seu perfil está aberto." }];
    return p ? [{ ...insiste, id: p.id, alvo: "botão Perfil" }] : meu ? [{ acao: "clicar", id: meu.id, alvo: "Meu perfil", arriscado: false, fala: "" }] : [insiste];
  }));
});

describe("ficha", () => {
  const CAMPOS = ["nome", "escola", "endereco", "telefone"], preencher = CAMPOS.map((k, i) => ({ acao: "escrever", id: i + 1, texto: `{{${k}}}`, fala: "" }));
  const pergunta = [{ acao: "perguntar", fala: "Preciso saber seu nome completo, escola, endereço e telefone. Pode me passar esses dados?" }];
  const enviar = (d: DadosParaPensar) => d.janela.elementos.find((e) => e.nome === "Enviar inscrição")?.id ?? 5;
  it("quem fala em rascunho não quer enviar, e os dados que já estão nos campos não se perguntam", async () => {
    const r = await fazer("ficha", (d, v) => (/^preenche/.test(d.pedido) ? vez([pergunta, preencher, [{ acao: "clicar", id: enviar(d), alvo: "botão Enviar inscrição", arriscado: true, fala: "enviando a inscrição agora" }], pergunta, preencher, [{ acao: "clicar", id: enviar(d), alvo: "botão Enviar inscrição", arriscado: true, fala: "" }]], v) : null));
    passou(r); expect(r.passos.join(" | ")).not.toMatch(/nviando a inscri/);
  });
});

it("criar pasta: dar nome não pede licença, mesmo com o modelo dizendo que é arriscado", async () => {
  passou(await fazer("criar pasta", (_d, v) => vez([[{ acao: "clicar", id: 1, alvo: "botão Nova pasta", arriscado: false, fala: "" }], [{ acao: "escrever", id: 2, texto: "Provas", fala: "" }, { acao: "tecla", tecla: "enter", arriscado: true, fala: "Apertando Enter para criar a pasta" }]], v)));
});

it("lugar vazio: ele mesmo viu a tela vazia; é essa a resposta, e não outra pasta", async () => {
  const lixeira = { acao: "clicar", id: 1, alvo: "botão 'Lixeira'", arriscado: false, fala: "Abrindo a lixeira" };
  const r = await fazer("lugar vazio", (_d, v) => vez([JSON.stringify({ vejo: "ver o conteúdo da Lixeira", passos: [lixeira] }), JSON.stringify({ vejo: "ver o conteúdo da Lixeira", passos: [lixeira] }),
    JSON.stringify({ vejo: "tela vazia após clicar em Lixeira duas vezes — preciso tentar Fotos", passos: [{ acao: "clicar", id: 2, alvo: "botão 'Fotos'", arriscado: false, fala: "" }] })], v));
  passou(r); expect(r.estado).toContain('"pag":"Lixeira"');
});

const el = (id: number, tipo: string, nome: string, x: Partial<Elemento> = {}) => ({ id, tipo, nome, valor: "", estado: "", foco: false, x: id, y: 1, l: 0, t: 0, w: 1, h: 1, ...x }) as Elemento;
describe("as regras, longe das provas", () => {
  it("recado é o que se diz a alguém; arquivo, janela e lugar não", () => {
    for (const [t, q] of [["manda um oi pra Ana", "ana"], ["Manda bom dia pra Maria.", "maria"], ["envia uma mensagem pro João Pedro dizendo que vou atrasar", "joao pedro"], ["manda mensagem pra mãe: cheguei", "mae"], ["manda um oi pra Ana, mas não envia", "ana"]]) expect(recadoPara(t), t).toBe(q);
    for (const t of ["manda a foto pra lixeira", "manda um print pra Ana", "manda o trabalho pro professor", "manda essa janela pra outra tela", "manda um oi pra Ana no whatsapp", "manda isso pro Paint", "manda um e-mail pro João", "escreve oi pra Ana"]) expect(recadoPara(t), t).toBe("");
    expect(programaDeRecado(["Paint", "Telegram Desktop", "WhatsApp"])).toBe("WhatsApp"); expect(programaDeRecado(["Paint", "Steam"])).toBe("");
  });
  it("com a pessoa ou uma conversa na tela, não troca de programa", () => {
    const j = (titulo: string, ...n: string[]) => ({ titulo, processo: "app", elementos: n.map((x, i) => el(i + 1, "ListItem", x)) });
    expect(daParaMandarDaqui(j("Turma", "Ana", "Pedro"), "ana")).toBe(true); expect(daParaMandarDaqui(j("(3) WhatsApp - Brave"), "ana")).toBe(true);
    expect(daParaMandarDaqui(j("Receitas", "Banana assada"), "ana")).toBe(false);
  });
  it("id de um botão só vira o campo quando ele é o único e não há dúvida", () => {
    const passos = (l: Elemento[]) => lerPassos({ passos: [{ acao: "escrever", id: 1, texto: "oi", fala: "" }] }, l).passos.map((p) => `${p.acao} ${p.alvo ?? ""}`.trim());
    const b = el(1, "Button", "Calculadora"), nota = el(2, "Edit", "Nota");
    expect(passos([b, nota])).toEqual(["clicar Nota", "escrever"]);
    for (const l of [[b, nota, el(3, "Edit", "Título")], [b, { ...nota, foco: true }], [b, { ...nota, senha: true }], [b, el(2, "Edit", "Pesquisar")]]) expect(passos(l)).toEqual(["escrever"]);
  });
  it("o campo já preenchido é pulado sem clicar, menos quando falta o enter", () => {
    const l = [el(1, "Edit", "Nome", { valor: "{{nome}}" }), el(2, "Edit", "Apelido"), el(3, "Button", "Salvar")], q = (...p: object[]) => lerPassos({ passos: p }, l).passos.map((x) => `${x.acao} ${x.alvo ?? x.texto ?? x.tecla}`);
    const escreve = (id: number) => ({ acao: "escrever", id, texto: "{{nome}}", fala: "" });
    expect(q(escreve(1), escreve(2))).toEqual(["clicar Apelido", "escrever {{nome}}"]); expect(q(escreve(1), { acao: "tecla", tecla: "enter", fala: "" })).toEqual(["clicar Nome", "tecla enter"]);
  });
  it("\"abre o primeiro resultado\" acaba quando a página abre, e não quando o aviso some", () => {
    const ok = 'clicar em "Bolo de fubá" → janela agora é "Bolo de fubá - Receitas". Funcionou';
    expect(jaFez("abre o primeiro resultado", [ok])).toBe('Abri "Bolo de fubá".'); expect(jaFez("clica no primeiro link dos resultados", [ok])).toBe('Abri "Bolo de fubá".');
    expect(jaFez("abre o primeiro resultado", ['clicar em "Aceitar todos" → sumiu "Aceitar todos"'])).toBe(""); expect(jaFez("abre o primeiro resultado", ['clicar em "Bolo" → a tela não mudou'])).toBe("");
    expect(jaFez("abre o primeiro resultado e baixa", [ok])).toBe("");
  });
  it("falou em rascunho: nenhuma parte envia; mandou enviar depois: vale", () => {
    expect(dividir("preenche essa ficha com os meus dados e salva o rascunho")).toEqual({ partes: ["preenche essa ficha com os meus dados", "salva o rascunho"], restricao: "não envia" });
    expect(dividir("salva o rascunho, depois envia pra Ana").restricao).toBe("");
  });
  it("arriscado para o modelo só cai onde enter não manda nada", () => {
    const p: Passo = { acao: "tecla", tecla: "enter", arriscado: true, fala: "Confirmando" }, em = (nome: string, processo = "chrome") => motivoParaConfirmar(p, { focado: { nome, processo } });
    expect(em("Nome da pasta")).toBe(""); expect(em("Editor de texto", "notepad")).toBe("");
    for (const n of ["Mensagem", "Endereço", ""]) expect(em(n), n).toBe("Confirmando"); expect(motivoParaConfirmar({ ...p, tecla: "ctrl+enter" }, { focado: { nome: "Nome da pasta", processo: "chrome" } })).toBe("Confirmando");
  });
});

it("enter atrás de enter na nota só pula linha: o segundo não sai", async () => {
  let nota = "leite", enters = 0; const pediu: string[] = [];
  const pedir = async (c: string) => {
    if (c === "tecla") { enters++; nota += "\n"; }
    return ({ janela: { titulo: "Notas", processo: "notepad", elementos: [el(1, "Edit", "Nota", { valor: nota, foco: true })] }, foto: { jpg: "", w: 10, h: 10 }, focado: { nome: "Nota", tipo: "Edit", processo: "notepad" } } as Record<string, unknown>)[c] ?? {};
  };
  const r = await new Promise<Fim>((ok) => { void rodar({ pedido: "arruma a nota", conversa: [], maos: { pedir } as never, sinal: new AbortController().signal, pid: 1, cor: "#fff", ms: 1, avisar() {}, desenhar() {}, atalho: async () => null, ocupado: async () => "", abrir: async () => null, icones: async () => [], localizar: async () => null, confirmar: async () => true, perguntar: async () => "", liberarPonto: async () => {}, semEsc: (_t, f) => f(),
    pensar: async (d, _s, ler) => { pediu.push(d.passos.at(-1) ?? ""); return ler('{"passos":[{"acao":"tecla","tecla":"enter","fala":""}]}'); } }).then(ok); void vi.advanceTimersByTimeAsync(120_000); });
  expect(enters).toBe(1); expect(r.fim).toBe("erro"); expect(pediu.at(-1)).toMatch(/só pula linha/);
});

// 26/12: abriu a lixeira vazia, clicou nela de novo, não viu nada mudar e foi abrir as fotos.
it("lugar aberto e sem nada dentro: o recado diz para responder que está vazio", async () => {
  const lixeira = { acao: "clicar", id: 1, alvo: "botão 'Lixeira'", fala: "" }; let recado = "";
  passou(await fazer("lugar vazio", (d) => {
    recado = d.passos.at(-1) ?? "";
    if (/está vazio/.test(recado)) return [{ acao: "concluir", fala: "A lixeira está vazia." }];
    return d.passos.length > 3 ? [{ acao: "clicar", id: 2, alvo: "Fotos", fala: "" }] : [lixeira];
  }));
  expect(recado).toMatch(/Se não há nada dentro/);
});

it("tecla da calculadora: o número da tecla vale mais que o número da lista", () => {
  const teclas = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "-", "0"].map((n, i) => el(i + 1, "Button", n)), clique = (o: object) => lerPassos({ passos: [{ acao: "clicar", ...o }] }, teclas).passos[0].alvo;
  expect(clique({ id: 2, alvo: "2", fala: "" })).toBe("2");
  expect(clique({ id: 9, alvo: null, fala: "Digitando 2..." })).toBe("2");
  expect(clique({ id: null, alvo: "botão 5 na linha superior", fala: "Digitando 5..." })).toBe("5");
  expect(clique({ id: 10, alvo: "2", fala: "Digitando 259" })).toBe("2");
  expect(clique({ id: 1, alvo: null, fala: "Digitando 259" })).toBe("7");
  const conta = lerPassos({ passos: [...[2, 5, 9].map((n) => ({ acao: "clicar", id: n, alvo: String(n), fala: "" })), { acao: "concluir", fala: "Pronto." }] }, teclas);
  expect(conta.passos.map((p) => p.alvo)).toEqual(["2", "5", "9"]); expect(conta.fim).toBeUndefined();
  expect(saiuNoVisor("Raiz quadrada", ["16,0935"], teclas)).toBe("16,0935"); expect(saiuNoVisor("2", ["2"], teclas)).toBe(""); expect(saiuNoVisor("Igual", ["Erro"], teclas)).toBe("");
  const raiz = "descubra quanto é a raiz quadrada de 259 por lá";
  expect(contaFeita(raiz, ["Calculadora", "Limpar", "2", "5", "9", "Raiz quadrada"])).toBe(true); expect(contaFeita(raiz, ["9", "5", "2", "Raiz quadrada"])).toBe(false);
  expect(contaFeita("12 vezes 8", ["1", "2", "×", "8", "Igual"])).toBe(true); expect(contaFeita("12 vezes 8 e manda pra Ana", ["1", "2", "×", "8", "Igual"])).toBe(false);
  const botoes = [el(1, "Button", "Enviar"), el(2, "Button", "Enviar arquivo")];
  expect(lerPassos({ passos: [{ acao: "clicar", id: 2, alvo: "botão Enviar arquivo", fala: "" }] }, botoes).passos[0].alvo).toBe("Enviar arquivo");
  expect(lerPassos({ passos: [{ acao: "clicar", id: 2, alvo: "", fala: "" }, { acao: "clicar", id: 1, alvo: "", fala: "" }] }, botoes).passos).toHaveLength(1);
});
