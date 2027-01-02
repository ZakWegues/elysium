import { beforeEach, describe, expect, it, vi } from "vitest";
/** O que falhou no celular dele em 25/12, com um celular de mentira que se comporta como o APK 2.40.0. */
const v = vi.hoisted(() => ({ senhas: [] as object[], pensar: [] as object[], dados: [] as { janela: { elementos: { valor?: string }[] }; passos: string[] }[], externos: [] as string[] }));
vi.mock("electron", () => ({ app: { getPath: () => "C:/pc", getAppPath: () => "", isPackaged: false, on: () => {} }, globalShortcut: { register: () => true, unregister: () => {} }, nativeTheme: {}, safeStorage: {}, screen: {}, ipcMain: { on: () => {} }, BrowserWindow: class {}, shell: { openExternal: async (u: string) => { v.externos.push(u); } } }));
vi.mock("../src/main/config", () => ({ getConfig: () => ({ lumeBloqueados: [], lumeCor: "#fff", lumeVelocidade: 100, lumeFalaNoJogo: false }), lerCofre: (q: string) => (q === "lumeSenhas" ? v.senhas : null), gravarCofre: () => {} }));
vi.mock("../src/main/fala", () => ({ estaFalando: () => false, falar: async () => {}, interromperTudo: () => {} }));
vi.mock("../src/main/lumeCamada", () => ({ abrirCamada: () => {}, areaDaCamada: () => null, enviarAoLume: () => {}, protegerCamada: () => {} }));
vi.mock("../src/main/lumeJanela", () => ({ abrirJanelaDoLume: () => {}, devolverJanela: () => {}, recolherJanela: () => {} }));
vi.mock("../src/services/gpuGuard", () => ({ quemOcupaGpu: async () => "" }));
vi.mock("../src/services/pesquisa", () => ({ acharNaWeb: async () => [] }));
vi.mock("../src/actions/appsInstalados", async (o) => ({ ...(await o<object>()), appsInstalados: async () => [] }));
vi.mock("../src/services/acharApp", async (o) => ({ ...(await o<object>()), pacotesNaLoja: async () => [] }));
vi.mock("../src/services/lume/cerebro", () => ({ aquecerCerebro() {}, localizar: async () => null, ver: null, acharValor: async () => "", triar: async (o: { pedido: string }) => ({ tipo: "conversa", pedido: o.pedido, resposta: "Oi." }),
  pensar: async (dados: { janela: { elementos: { valor?: string }[] }; passos: string[] }, _s: unknown, ler: (t: string) => unknown) => { v.dados.push(JSON.parse(JSON.stringify(dados))); return ler(JSON.stringify(v.pensar.shift() ?? { acao: "concluir", fala: "Pronto." })); } }));
import { estadoDoLume, pararLume, responderAoLume, visitaDoCelular } from "../src/main/lume";
import { loginDe, lerLogin } from "../src/services/lume/login";
import { dividir } from "../src/services/lume/partes";
import { ehTarefaDoLume } from "../src/services/lume/ponte";
import { teclasNaTela } from "../src/services/lume/tarefa";
import type { Elemento } from "../src/services/lume/tipos";
import type { Entrega, Resposta } from "../src/services/lume/maosDoCelular";

type El = { tipo: string; nome: string; valor?: string; senha?: boolean; foco?: boolean };
interface Tela { titulo: string; url?: string; els: El[]; aoTocar?: (nome: string) => void }
class Fone {
  tela: Tela = { titulo: "Início", els: [] }; fez: string[] = []; cobriu: unknown[] = []; escritos: string[] = []; foco = "";
  /** `interrompido` do APK: o que sobrou da tarefa anterior, até o `montar` rodar. */
  velho: { erro: string; parado: string } | null = null; sites: Record<string, Tela> = {};
  id = ""; motivo: string | null = null;
  private els() { return this.tela.els.map((e, i) => ({ id: i + 1, x: 50, y: 10 + i * 20, l: 0, t: i * 20, w: 100, h: 18, ...e, foco: e.nome === this.foco })); }
  ordem(cmd: string, d: Record<string, unknown>): Partial<Resposta> {
    if (this.velho && !["terminar", "parar"].includes(cmd)) return this.velho;
    this.fez.push(cmd);
    if (cmd === "abrir" && d.url) { this.fez.push(`site ${d.url}`); this.tela = this.sites[String(d.url)] ?? { titulo: "Página", url: String(d.url), els: [] }; return { ok: { aberto: "Chrome" } }; }
    if (cmd === "abrir") { this.fez.push(`app ${d.nome}`); this.tela = { titulo: String(d.nome), els: [{ tipo: "Button", nome: "√" }] }; return { ok: { aberto: "Calculadora" } }; }
    if (cmd === "janela") return { ok: { titulo: this.tela.titulo, processo: "chrome", elementos: this.els() } };
    if (cmd === "foto") { if (d.cobrir) this.cobriu.push(d.cobrir); return { ok: { jpg: "x", mini: "", w: 100, h: 200 } }; }
    if (cmd === "endereco") return { ok: { url: this.tela.url ?? "", processo: "chrome" } };
    if (cmd === "ponto") return { ok: { nome: this.els().find((e) => e.y === d.y)?.nome ?? "" } };
    if (cmd === "focado") { const e = this.els().find((x) => x.foco); return { ok: { nome: e?.nome ?? "", tipo: e?.tipo ?? "Pane", senha: e?.senha, processo: "chrome" } }; }
    if (cmd === "escrever") { this.escritos.push(String(d.texto)); const e = this.tela.els.find((x) => x.nome === this.foco); if (e) e.valor = e.senha ? "••••" : String(d.texto); }
    if (cmd === "clicar") { const e = this.els().find((x) => x.y === d.y); if (e) { this.fez.push(`toca ${e.nome}`); if (e.tipo === "Edit") this.foco = e.nome; this.tela.aoTocar?.(e.nome); } }
    return { ok: {} };
  }
  /** O laço do APK: busca ordens, faz e devolve, sem repetir a que já fez. */
  async pedir(pedido: string, aoConfirmar: (motivo: string, f: Fone) => void = () => {}): Promise<string> {
    const c = await visitaDoCelular({ comecar: pedido, decidir: true }); if (!("id" in c)) return JSON.stringify(c);
    this.id = c.id;
    let respostas: Resposta[] = [], perguntou = ""; const feitas = new Set<number>();
    for (;;) {
      const e = await visitaDoCelular({ id: c.id, respostas, motivo: this.motivo }) as Entrega; respostas = [];
      if (e.estado.confirma && e.estado.confirma !== perguntou) { perguntou = e.estado.confirma; aoConfirmar(perguntou, this); } else if (!e.estado.confirma) perguntou = "";
      for (const { n, cmd, dados } of e.cmds) if (!feitas.has(n)) { feitas.add(n); respostas.push({ n, ...this.ordem(cmd, dados) }); }
      if (e.fim) return e.fim.texto;
    }
  }
}
const registro: string[] = [];
beforeEach(() => { v.senhas = []; v.pensar = []; v.dados = []; registro.length = 0; vi.spyOn(console, "log").mockImplementation((...a) => { registro.push(a.join(" ")); }); return () => { vi.restoreAllMocks(); }; });

describe("conta com a calculadora do celular", () => {
  it.each([["Abre a calculadora e descubra quanto é a raiz quadrada de 19 por lá", "4,35889894354"], ["abre a calculadora e descobre a raiz de 259", "16,0934769394"], ["abre a calculadora e faz 12 vezes 8 nela", "96"], ["abre a calculadora e vê ali a raiz quadrada de 144", "12"],
    ["abrir a calculadora e descobrir a raiz de 259", "16,0934769394"], ["abre a calculadora pra descobrir a raiz de 259", "16,0934769394"], ["usa a calculadora pra descobrir a raiz de 259", "16,0934769394"], ["quero saber a raiz de 259 abre a calculadora", "16,0934769394"], ["mano abre a calculadora ai e descobre quanto que é a raiz de 259", "16,0934769394"], ["abre a calc e tira a raiz de 259", "16,0934769394"], ["abre a calculadora, raiz de 259", "16,0934769394"], ["abre a calculadora e descobre a rais de 259", "16,0934769394"], ["abre a calculadora e faz √259", "16,0934769394"]])("%s", async (p, r) => {
    const f = new Fone(), t = await f.pedir(p);
    expect(t).toContain(` = ${r}.`); expect(f.fez).toContain("app calculadora"); expect(f.fez.some((x) => x.startsWith("toca"))).toBe(false); expect(v.dados).toEqual([]);
  });
});

describe("\"Erro\" na tela não é resultado", () => {
  it("numa pergunta qualquer, o cérebro tenta outro caminho", async () => {
    v.pensar = [{ acao: "concluir", fala: "O resultado é Erro." }, { acao: "concluir", fala: "A média da turma é 7,5." }];
    const f = new Fone(), t = await f.pedir("qual é a média da turma nessa tela");
    expect(t).toBe("A média da turma é 7,5."); expect(v.dados[1].passos.join()).toContain("não é o resultado");
  });
});

const login = (f: Fone, depois: () => Tela): Tela => ({ titulo: "Log In - Chess.com", url: "https://www.chess.com/login", els: [{ tipo: "Edit", nome: "Username" }, { tipo: "Edit", nome: "Password", senha: true }, { tipo: "Button", nome: "Log In" }], aoTocar: (n) => { if (n === "Log In") f.tela = depois(); } });
const casa = (): Tela => ({ titulo: "Chess.com", url: "https://www.chess.com/home", els: [{ tipo: "Button", nome: "Play" }] });
const digitar = (f: Fone): void => { const l = f.tela.els.filter((e) => e.tipo === "Edit"); if (l[0]) l[0].valor = "nome-que-ele-digitou"; if (l[1]) l[1].valor = "segredo-dele"; };

describe("entrar numa conta", () => {
  it.each(["me ajuda a fazer login no chess.com, no site", "entra na minha conta do chess.com", "faz login no chess", "loga no chess.com pra mim", "ajudar a fazer login no chess.com no site", "me ajuda a entrar no chess.com", "abre o chess.com e faz login", "abre o chess.com e entra na minha conta", "entra no chess.com e loga na minha conta", "no chess.com faz login pra mim", "abre o site chess.com e me ajuda a fazer login", "abre o chess.com no site e me ajuda a fazer login", "loga na minha conta do chess.com", "faz login pra mim no chess.com", "consegue fazer login no chess.com pra mim?", "mano loga no chess.com ai", "faz log in no chess.com", "faz loguin no chess.com", "quero acessar o chess.com com a minha conta", "fazer login chess.com", "faz login no chesss.com"])("%s: abre a página de entrar e espera ele digitar", async (p) => {
    const f = new Fone(), motivos: string[] = []; f.sites["https://www.chess.com/login"] = login(f, casa);
    const t = await f.pedir(p, (m, x) => { motivos.push(m); digitar(x); setTimeout(() => responderAoLume(true), 5); });
    expect(motivos).toEqual(["Entrar em chess.com, depois que você digitar usuário e senha na tela"]);
    expect(t).toMatch(/^Pronto, você entrou no chess(?:\.com)?\.$/); expect(f.fez).toContain("site https://www.chess.com/login"); expect(f.fez).toContain("toca Log In"); expect(f.escritos).toEqual([]);
    expect(JSON.stringify([v.dados, registro, estadoDoLume()])).not.toMatch(/nome-que-ele-digitou|segredo-dele/);
  });
  it("não entrou: confere e pede de novo, sem repetir o que ele digitou; o cérebro e a foto não veem os campos", async () => {
    const f = new Fone(), motivos: string[] = []; let vez = 0; f.sites["https://www.chess.com/login"] = login(f, () => (++vez > 1 ? casa() : f.tela));
    const t = await f.pedir("faz login no chess.com", (m, x) => { motivos.push(m); digitar(x); setTimeout(() => responderAoLume(true), 5); });
    expect(motivos).toEqual(["Entrar em chess.com, depois que você digitar usuário e senha na tela", "Tentar de novo em chess.com, depois que você conferir usuário e senha na tela"]);
    expect(t).toBe("Pronto, você entrou no chess.com."); expect(f.cobriu.length).toBeGreaterThan(0);
    expect(JSON.stringify([v.dados, registro, estadoDoLume()])).not.toMatch(/nome-que-ele-digitou|segredo-dele/);
  }, 20_000);
  it("com a senha no cofre, para o endereço certo: usa a dele e não pergunta", async () => {
    v.senhas = [{ onde: "chess.com", usuario: "eu", senha: "do-cofre-1" }];
    v.pensar = [{ passos: [{ acao: "clicar", id: 1, fala: "No usuário" }, { acao: "escrever", texto: "{{usuario}}", fala: "Usuário" }] }, { passos: [{ acao: "clicar", id: 2, fala: "Na senha" }, { acao: "escrever", texto: "{{senha}}", fala: "Senha" }] }, { acao: "clicar", id: 3, fala: "Entrando" }];
    const f = new Fone(), motivos: string[] = []; f.sites["https://www.chess.com/login"] = login(f, casa);
    const t = await f.pedir("faz login no chess.com", (m) => { motivos.push(m); responderAoLume(false); });
    expect(motivos).toEqual([]); expect(f.escritos).toEqual(["eu", "do-cofre-1"]); expect(t).toBe("Pronto, você entrou no chess.com."); expect(registro.join()).not.toContain("do-cofre-1");
  }, 20_000);
  it("Parar no meio da espera para na hora, e diz o que faltou; Não também", async () => {
    const f = new Fone(); f.sites["https://www.chess.com/login"] = login(f, casa); let em = 0;
    const t = await f.pedir("faz login no chess.com", () => { em = Date.now(); setTimeout(pararLume, 5); });
    expect(Date.now() - em).toBeLessThan(500); expect(t).toMatch(/^Parei\. .*Faltou: faz login no chess\.com\./); expect(f.escritos).toEqual([]);
    const g = new Fone(); g.sites["https://www.chess.com/login"] = login(g, casa);
    expect(await g.pedir("faz login no chess.com", () => { setTimeout(() => responderAoLume(false), 5); })).toContain("Certo, parei antes de entrar no chess.com");
  }, 20_000);
  it("sem a página conhecida: abre o site, e o cérebro toca em Entrar", async () => {
    const f = new Fone(); f.sites["https://term.ooo"] = { titulo: "Termo", url: "https://term.ooo", els: [{ tipo: "Button", nome: "Entrar" }], aoTocar: () => { f.tela = { ...login(f, () => ({ ...casa(), url: "https://term.ooo/" })), url: "https://term.ooo/entrar" }; } };
    v.pensar = [{ acao: "clicar", id: 1, fala: "Tocando em Entrar" }];
    expect(await f.pedir("faz login no termo", (_m, x) => { digitar(x); setTimeout(() => responderAoLume(true), 5); })).toBe("Pronto, você entrou no termo.");
  }, 20_000);
  it("banco, página sem https e verificação de robô ficam com ele", async () => {
    const f = new Fone(); expect(await f.pedir("faz login no nubank")).toMatch(/banco/i); expect(f.fez).toEqual([]);
    f.sites["https://www.chess.com/login"] = { ...login(f, casa), url: "http://www.chess.com/login" };
    expect(await f.pedir("faz login no chess.com")).toContain("sem https");
    const g = new Fone(), motivos: string[] = [];
    g.sites["https://www.chess.com/login"] = login(g, () => ({ titulo: "Chess.com", url: "https://www.chess.com/login", els: [{ tipo: "Text", nome: "Confirme que você não é um robô" }] }));
    await g.pedir("faz login no chess.com", (m, x) => { motivos.push(m); if (motivos.length > 1) x.tela = casa(); else digitar(x); setTimeout(() => responderAoLume(true), 5); });
    expect(motivos[1]).toBe("Continuar, depois que você fizer a verificação na tela");
  }, 20_000);
  it("um campo de senha no meio de outro pedido: primeiro tenta seguir sem ela, e depois espera por ele", async () => {
    const pede = { passos: [{ acao: "clicar", id: 1, fala: "Na senha" }, { acao: "escrever", texto: "{{senha}}", fala: "Senha" }] };
    v.pensar = [pede, { passos: [{ acao: "clicar", id: 1, fala: "Na senha" }, { acao: "escrever", texto: "{{senha}}", fala: "Senha" }] }, { acao: "concluir", fala: "Abri o boletim." }];
    const f = new Fone(), motivos: string[] = []; f.tela = { titulo: "Escola", url: "https://escola.com/x", els: [{ tipo: "Edit", nome: "Senha", senha: true }, { tipo: "Button", nome: "Entrar" }], aoTocar: (n) => { if (n === "Entrar") f.tela = { titulo: "Boletim", url: "https://escola.com/b", els: [] }; } };
    expect(await f.pedir("clica no boletim da escola", (m) => { motivos.push(m); setTimeout(() => responderAoLume(true), 5); })).toBe("Abri o boletim."); expect(motivos).toHaveLength(1);
  }, 20_000);
});

const campos = (...els: El[]): Tela => ({ titulo: "x", url: "https://www.chess.com/login", els });
const entra = async (f: Fone, pedido = "faz login no chess.com", aoSim: (x: Fone, vez: number) => void = (x) => digitar(x)) => { const motivos: string[] = []; const t = await f.pedir(pedido, (m, x) => { motivos.push(m); aoSim(x, motivos.length); setTimeout(() => responderAoLume(true), 5); }); return { t, motivos }; };
describe("só diz que entrou quando entrou (25/12)", () => {
  it.each([
    ["outro site na frente", { titulo: "Notícias", url: "https://g1.globo.com/", els: [{ tipo: "Button", nome: "Menu" }] }, /não consegui confirmar.*g1\.globo\.com/i],
    ["outro aplicativo na frente", { titulo: "WhatsApp", url: "", els: [{ tipo: "Button", nome: "Conversas" }] }, /não consegui confirmar/i],
    ["código em duas etapas pelo endereço", { titulo: "Chess.com", url: "https://www.chess.com/two_step_verification", els: [{ tipo: "Edit", nome: "Código" }] }, /verificação/i],
    ["código de 6 dígitos", { titulo: "Chess.com", url: "https://www.chess.com/x", els: [{ tipo: "Text", nome: "Digite o código de 6 dígitos que enviamos" }, { tipo: "Edit", nome: "Código" }] }, /verificação/i],
    ["confirmar o e-mail", { titulo: "Chess.com", url: "https://www.chess.com/x", els: [{ tipo: "Text", nome: "Confirme seu e-mail" }, { tipo: "Button", nome: "Reenviar" }] }, /verificação/i],
  ])("%s", async (_n, tela, r) => {
    const f = new Fone(); f.sites["https://www.chess.com/login"] = login(f, () => tela as Tela);
    const { t } = await entra(f); expect(t).toMatch(r); expect(t).not.toMatch(/^Pronto|já deve estar/);
  }, 20_000);
  it("sem internet não é estar na conta", async () => {
    const f = new Fone(); f.sites["https://www.chess.com/login"] = { titulo: "chess.com", url: "https://chess.com", els: [{ tipo: "Text", nome: "Sem Internet" }, { tipo: "Text", nome: "ERR_INTERNET_DISCONNECTED" }] };
    expect(await f.pedir("faz login no chess.com")).toMatch(/não abriu/);
  }, 20_000);
  it("a página levou para outro domínio: para antes de pedir a senha", async () => {
    const f = new Fone(); f.sites["https://www.chess.com/login"] = { ...login(f, casa), url: "https://chess-login.example.com/login" };
    const { t, motivos } = await entra(f); expect(motivos).toEqual([]); expect(t).toMatch(/example\.com.*Não digite sua senha/);
  }, 20_000);
});
describe("o botão certo de entrar", () => {
  const user: El = { tipo: "Edit", nome: "Username" }, pass: El = { tipo: "Edit", nome: "Password", senha: true };
  it("dois \"Log In\": o de baixo do campo; \"Entrar na conta\" também serve", async () => {
    for (const els of [[{ tipo: "Button", nome: "Log In" }, user, pass, { tipo: "Button", nome: "Log In" }], [user, pass, { tipo: "Button", nome: "Entrar com Google" }, { tipo: "Button", nome: "Entrar na conta" }]] as El[][]) {
      const f = new Fone(); f.sites["https://www.chess.com/login"] = { ...campos(...els), aoTocar: (n) => { if (/^(Log In|Entrar na conta)$/.test(n)) f.tela = casa(); } };
      const { t, motivos } = await entra(f, "faz login no chess.com", () => {}); expect(motivos).toHaveLength(1); expect(t).toBe("Pronto, você entrou no chess.com.");
    }
    const e = [user, { ...pass }, { tipo: "Button", nome: "Log In" }].map((x, i) => ({ id: i, x: 5, y: 10 + i * 20, l: 0, t: i * 20, w: 9, h: 18, ...x })) as Elemento[];
    expect(lerLogin({ titulo: "", processo: "", elementos: [{ ...e[2], y: -10, t: -20 }, ...e] }).entrar).toBe(e[2]);
  }, 20_000);
  it("botão que ele não reconhece: o cérebro toca, sem ver o que foi digitado", async () => {
    const f = new Fone(); f.sites["https://www.chess.com/login"] = { ...campos({ ...user }, { ...pass }, { tipo: "Button", nome: "Bora jogar" }), aoTocar: (n) => { if (n === "Bora jogar") f.tela = casa(); } };
    v.pensar = [{ acao: "clicar", id: 3, fala: "Entrando" }];
    const { t, motivos } = await entra(f); expect(motivos).toHaveLength(1); expect(t).toBe("Pronto, você entrou no chess.com."); expect(v.dados).toHaveLength(1); expect(JSON.stringify(v.dados)).not.toMatch(/nome-que-ele-digitou|segredo-dele/);
  }, 20_000);
  it("rodapé do reCAPTCHA não é verificação: página só com o usuário segue", async () => {
    const f = new Fone(); f.sites["https://accounts.spotify.com/login"] = { titulo: "Spotify", url: "https://accounts.spotify.com/pt-BR/login", els: [{ tipo: "Edit", nome: "E-mail ou nome de usuário" }, { tipo: "Button", nome: "Continuar" }, { tipo: "Text", nome: "Este site é protegido pelo reCAPTCHA. A Política de Privacidade do Google se aplica." }], aoTocar: (n) => { if (n === "Continuar") f.tela = { titulo: "Spotify", url: "https://open.spotify.com/", els: [{ tipo: "Button", nome: "Início" }, { tipo: "Text", nome: "protected by reCAPTCHA" }] }; } };
    const { t, motivos } = await entra(f, "faz login no spotify", () => {}); expect(motivos).toEqual(["Entrar em accounts.spotify.com, depois que você digitar usuário e senha na tela"]); expect(t).toBe("Pronto, você entrou no spotify.");
  }, 20_000);
});
describe("o que ele digitou não vai para o cérebro (25/12)", () => {
  const aberta = (f: Fone): Tela => ({ titulo: "Escola", url: "https://escola.com/x", els: [{ tipo: "Edit", nome: "Usuário" }, { tipo: "Edit", nome: "Senha", senha: true }, { tipo: "Button", nome: "Entrar" }], aoTocar: (n) => { if (n === "Entrar") f.tela.els[1].senha = false; } });
  it("senha à mostra no meio de outro pedido", async () => {
    const pede = { passos: [{ acao: "clicar", id: 2, fala: "Na senha" }, { acao: "escrever", texto: "{{senha}}", fala: "Senha" }] };
    v.pensar = [pede, pede, { acao: "clicar", id: 3, fala: "Entrando" }, { acao: "concluir", fala: "Abri o boletim." }];
    const f = new Fone(); f.tela = aberta(f);
    await f.pedir("clica no boletim da escola", (_m, x) => { digitar(x); x.tela.els[1].senha = false; setTimeout(() => responderAoLume(true), 5); });
    expect(v.dados.length).toBeGreaterThan(2); expect(JSON.stringify([v.dados, registro, estadoDoLume()])).not.toMatch(/nome-que-ele-digitou|segredo-dele/);
  }, 20_000);
  it("mostrou a senha, Parar e \"continua\"", async () => {
    const f = new Fone(); f.sites["https://www.chess.com/login"] = { ...login(f, casa), els: [{ tipo: "Edit", nome: "Username" }, { tipo: "Edit", nome: "Password", senha: true }, { tipo: "Button", nome: "Bora" }] };
    await f.pedir("faz login no chess.com", (_m, x) => { digitar(x); x.tela.els[1].senha = false; setTimeout(pararLume, 5); });
    await f.pedir("continua", (_m, x) => { void x; setTimeout(() => responderAoLume(false), 5); });
    expect(JSON.stringify([v.dados, registro, estadoDoLume()])).not.toMatch(/nome-que-ele-digitou|segredo-dele/);
  }, 20_000);
  it("a senha dita no pedido não vai no texto do pedido", async () => {
    const f = new Fone(); f.tela = aberta(f); v.pensar = [];
    await f.pedir("clica em entrar na escola com a senha Abc12345", () => {}); expect(v.dados.length).toBeGreaterThan(0); expect(JSON.stringify(v.dados)).not.toContain("Abc12345");
  }, 20_000);
});
describe("não diz \"Pronto\" sem ter feito nada (25/12)", () => {
  it("cobra uma vez e depois conta a verdade", async () => {
    v.pensar = [{ acao: "concluir", fala: "Pronto." }, { acao: "concluir", fala: "Pronto, cliquei." }];
    const f = new Fone(); f.tela = { titulo: "Página", url: "https://a.com", els: [{ tipo: "Button", nome: "Azul" }] };
    expect(await f.pedir("clica no botão azul")).toMatch(/Não mexi em nada/); expect(v.dados[1].passos.join()).toContain("você ainda não fez nada");
    v.pensar = [{ acao: "concluir", fala: "O modo escuro já está ligado." }, { acao: "concluir", fala: "O modo escuro já está ligado." }];
    expect(await f.pedir("clica no modo escuro")).toContain("já está ligado");
  }, 20_000);
});
describe("teclas na tela só quando há um teclado de números (25/12)", () => {
  const bt = (...n: string[]) => n.map((nome, i) => ({ id: i, tipo: "Button", nome, x: i, y: i, l: 0, t: 0, w: 1, h: 1 })) as Elemento[];
  const dez = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  it("calendário e lista de páginas não são teclado; 1.296 é mil duzentos e noventa e seis", () => {
    expect(teclasNaTela("25", bt(...Array.from({ length: 31 }, (_, i) => String(i + 1))))).toBeNull(); expect(teclasNaTela("12", bt("1", "2", "3"))).toBeNull();
    expect(teclasNaTela("1.296", bt(...dez, ","))?.map((e) => e.nome).join("")).toBe("1296"); expect(teclasNaTela("2,5", bt(...dez, ","))?.map((e) => e.nome).join("")).toBe("2,5");
  });
  it("PIN é com ele; e se a tela troca no meio, para de tocar", async () => {
    const f = new Fone(), motivos: string[] = []; f.tela = { titulo: "Cofre", els: [{ tipo: "Text", nome: "Digite seu PIN" }, ...dez.map((nome) => ({ tipo: "Button", nome }))] };
    v.pensar = [{ acao: "escrever", texto: "1234", fala: "PIN" }, { acao: "concluir", fala: "Falta o PIN." }];
    await f.pedir("aperta o botão do cofre", (m) => { motivos.push(m); setTimeout(() => responderAoLume(false), 5); }); expect(motivos).toEqual(["Continuar, depois que você digitar o PIN ou a senha na tela"]); expect(f.fez.some((x) => /^toca \d/.test(x))).toBe(false);
    const g = new Fone(); g.tela = { titulo: "Telefone", els: dez.map((nome) => ({ tipo: "Button", nome })), aoTocar: () => { g.tela = { titulo: "Fotos", els: dez.map((n) => ({ tipo: "Button", nome: `Apagar ${n}` })) }; } };
    v.pensar = [{ acao: "escrever", texto: "962", fala: "Número" }, { acao: "concluir", fala: "Não deu para digitar." }];
    await g.pedir("digita 962 no telefone"); expect(g.fez.filter((x) => x.startsWith("toca"))).toEqual(["toca 9"]);
  }, 20_000);
});
describe("para onde o login vai (25/12)", () => {
  it.each([["faz login no chesss.com", "https://www.chess.com/login"], ["faz login no instagran.com", "https://www.instagram.com/accounts/login/"], ["entra na minha conta do facebok", "https://www.facebook.com/login"], ["loga no meu insta", "https://www.instagram.com/accounts/login/"], ["faz login na minha conta do github", "https://github.com/login"], ["faz login no lichess", "https://lichess.org/login"], ["faz login no mercado livre", "https://mercadolivre.com.br"]])("%s", (p, url) => { expect(loginDe(p)).toMatchObject({ url }); });
  it.each(["faz login no nubanc.com", "faz login no bancodobrasil.com.br", "loga no picpai"])("%s: banco não", (p) => { expect(loginDe(p)).toHaveProperty("falta"); });
  it("o resto do pedido continua sendo outra parte", () => {
    expect(dividir("abre o chess.com e faz login e depois abre as mensagens").partes).toEqual(["abre o chess.com e faz login", "abre as mensagens"]);
    expect(dividir("abre o Discord e o Spotify").partes).toHaveLength(2); expect(loginDe("abre o chess.com e joga uma partida")).toBeNull(); expect(ehTarefaDoLume("usa a calculadora pra descobrir a raiz de 259")).toBe(true);
  });
  it("Parar e pedir outra no mesmo instante: espera a primeira acabar", async () => {
    const f = new Fone(); f.sites["https://www.chess.com/login"] = login(f, casa); let outra: Promise<string> | null = null; const g = new Fone();
    await f.pedir("faz login no chess.com", () => { pararLume(); outra = g.pedir("abre a calculadora e descobre a raiz de 259"); });
    expect(await outra!).toContain("16,0934769394");
  }, 20_000);
});

describe("o parado que sobrou da tarefa anterior", () => {
  it("a primeira ordem tenta de novo até o celular se arrumar", async () => {
    const f = new Fone(); f.velho = { erro: "parado", parado: "parar" }; setTimeout(() => { f.velho = null; }, 300);
    expect(await f.pedir("abre a calculadora")).toContain("Abri");
  });
  it("não passou em 2 s: desiste e diz o que faltou", async () => {
    const f = new Fone(); f.velho = { erro: "a tela foi bloqueada", parado: "parar" }; const t0 = Date.now(), t = await f.pedir("clica no botão azul");
    expect(Date.now() - t0).toBeGreaterThan(1500); expect(Date.now() - t0).toBeLessThan(4000);
    expect(t).toBe('Parei antes de começar. Faltou: clica no botão azul. Diga "tenta de novo" que eu recomeço.'); expect(registro.join("\n")).toContain("tela bloqueada");
  });
  it("Parar de verdade vale na hora, mesmo aí", async () => {
    const f = new Fone(); f.velho = { erro: "parado", parado: "parar" }; const t0 = Date.now(); setTimeout(pararLume, 100);
    await f.pedir("clica no botão azul"); expect(Date.now() - t0).toBeLessThan(600);
  });
});

it.each(["loga o treino de hoje", "abre a conta de luz", "faz login no app do discord", "faz login na escola nova", "entra na conta que a professora mandou"])("não é página de entrar: %s", (p) => { expect(loginDe(p)).toBeNull(); });

describe("quem mandou parar", () => {
  const rodando = async (f: Fone, fazer: (id: string) => void): Promise<string> => { const t = f.pedir("faz login no chess.com", () => { setTimeout(() => fazer(f.id), 5); }); return t; };
  const novo = (): Fone => { const f = new Fone(); f.sites["https://www.chess.com/login"] = login(f, casa); return f; };
  it("o aviso atrasado da tarefa anterior não para a de agora; o dela para, e sem id também", async () => {
    let seguiu = false;
    expect(await rodando(novo(), (id) => { pararLume({ id: "c-de-antes", motivo: "botao" }); seguiu = estadoDoLume().trabalhando; setTimeout(() => pararLume({ id, motivo: "toque" }), 50); })).toMatch(/^Parei\./);
    expect(seguiu).toBe(true); expect(registro.join("\n")).toContain("parou: celular (toque)");
    expect(await rodando(novo(), () => pararLume())).toMatch(/^Parei\./); expect(registro.join("\n")).toContain("parou: botão");
  }, 20_000);
  it("motivo que não é dos cinco vira \"desconhecido\"; e o da visita também vai para o registro", async () => {
    await rodando(novo(), (id) => pararLume({ id, motivo: "Maria mandou" })); expect(registro.join("\n")).toContain("parou: celular (desconhecido)"); expect(registro.join("\n")).not.toContain("Maria");
    const f = novo(); f.velho = { erro: "a tela foi bloqueada", parado: "parar" }; f.motivo = "tela"; await f.pedir("faz login no chess.com"); expect(registro.join("\n")).toContain("parou: celular (tela)");
  }, 20_000);
});

it("parou no meio: conta até onde chegou e o que faltou; o registro diz quem parou, sem nada da tela nem do que foi escrito", async () => {
  const f = new Fone(); f.tela = { titulo: "Notas secretas", els: [{ tipo: "Edit", nome: "Campo Particular" }] };
  v.pensar = [{ passos: [{ acao: "clicar", id: 1, fala: "Clicando no campo" }, { acao: "escrever", texto: "texto particular", fala: "Escrevendo" }] }, { passos: [] }, { acao: "clicar", alvo: "botão roxo", fala: "Procurando" }];
  const passo = f.ordem.bind(f); f.ordem = (c, d) => { if (v.dados.length > 2 && c === "janela") f.velho = { erro: "você mexeu na tela", parado: "toque" }; return passo(c, d); };
  const pediu: string[] = []; const t = await f.pedir("preenche o campo e salva o cadastro do jeito certo", (motivo) => { pediu.push(motivo); responderAoLume(false); });
  expect(pediu).toEqual(["Continuar de onde parei. Pausei porque você mexeu na tela"]); expect(t).toMatch(/Certo, parei aqui.*continua/);
  const l = registro.filter((x) => x.includes("[lume]") && x.includes("parou:")).join("\n");
  expect(l).toContain("parou: toque"); expect(l).toMatch(/3 respostas, 1 inválida, 1 busca de ponto/); expect(l).toContain("escrever");
  expect(registro.join("\n")).not.toMatch(/particular|secretas|roxo|cadastro/i);
}, 20_000);
