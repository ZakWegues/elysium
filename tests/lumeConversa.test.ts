import { beforeEach, expect, it, vi } from "vitest";
const v = vi.hoisted(() => ({ trouxe: [] as number[], depois: "", abertas: [] as unknown[], url: "", aberto: [] as string[], triar: null as unknown as (o: { pedido: string }) => Promise<unknown>, rodou: [] as { pedido: string; feitos?: string[] }[], fim: { fim: "feito", texto: "Feito." }, passo: "", jogo: {} as object, janelas: [] as string[], ligou: 0 }));
vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp", getAppPath: () => "", isPackaged: false, on: () => {} }, globalShortcut: { register: () => true, unregister: () => {} }, nativeTheme: {}, safeStorage: {}, screen: { getAllDisplays: () => [{}, {}],}, shell: { openExternal: async (u: string) => { v.aberto.push(u); if (!v.depois) v.url = u; } }, ipcMain: { on: () => {} }, BrowserWindow: class {} }));
vi.mock("node:child_process", async (o) => ({ ...(await o<object>()), execFile: (_a: unknown, _b: unknown, _c: unknown, f: (e: null, s: string) => void) => f(null, "Calculadora\n") }));
vi.mock("../src/actions/appsInstalados", async (o) => ({ ...(await o<object>()), appsInstalados: async () => [{ nome: "Calculadora", appId: "calc" }] }));
vi.mock("../src/main/config", () => ({ getConfig: () => ({ lumeBloqueados: [], lumeCor: "#fff", lumeVelocidade: 50, lumeFalaNoJogo: true }), lerCofre: () => null, gravarCofre: () => {} }));
vi.mock("../src/main/fala", () => ({ estaFalando: () => false, falar: async () => {}, interromperTudo: () => {} }));
vi.mock("../src/main/lumeCamada", () => ({ abrirCamada: () => {}, areaDaCamada: () => null, enviarAoLume: () => {}, protegerCamada: () => {} }));
vi.mock("../src/main/lumeJanela", () => ({ abrirJanelaDoLume: () => {}, devolverJanela: () => {}, recolherJanela: () => {} }));
vi.mock("../src/services/lume/cerebro", () => ({ pensar: null, localizar: null, ver: null, triar: (o: { pedido: string; janela: string }) => { v.janelas.push(o.janela); return v.triar(o); } }));
vi.mock("../src/services/lume/maos", () => ({ MaosDoWindows: class { ligar(): void { v.ligou++; } fechar(): void {} async pedir(c: string, q?: { h?: number }): Promise<unknown> { if (c === "trazer") { v.trouxe.push(q?.h ?? 0); v.url = v.depois; } return c === "janelas" ? { janelas: v.abertas } : c === "jogo" ? v.jogo : c === "endereco" ? { url: v.url } : c === "area" ? { elementos: [] } : { titulo: "Bloco", processo: "x", elementos: [] }; } } }));
vi.mock("../src/services/lume/tarefa", () => ({ rodar: async (d: { pedido: string; feitos?: string[]; atalho(j: unknown, pedido: string): Promise<{ fim: string } | null>; avisar(e: string, d: unknown): void }) => {
  v.rodou.push({ pedido: d.pedido, feitos: d.feitos }); if (v.passo) d.avisar("passo", { texto: v.passo });
  const a = await d.atalho({ titulo: "", processo: "", elementos: [] }, d.pedido); return a ? { fim: "feito", texto: a.fim } : v.fim; } }));
import { atenderNoLume, estadoDoLume, pararLume, pedirAoLume, podeRetomar, responderAoLume } from "../src/main/lume";
import { definirLume, type PonteDoLume } from "../src/services/lume/ponte";

beforeEach(() => { v.url = ""; v.aberto = []; v.rodou = []; v.passo = ""; v.jogo = {}; v.janelas = []; v.fim = { fim: "feito", texto: "Feito." }; v.triar = async () => { throw new Error("não era para pensar"); }; definirLume({ ensinada: () => false, retoma: podeRetomar } as unknown as PonteDoLume); });

it("conversa: responde sem mexer na tela", async () => {
  v.triar = async () => ({ tipo: "conversa", pedido: "oi", resposta: "Oi!" });
  expect(await atenderNoLume("oi")).toEqual({ fim: "feito", texto: "Oi!" });
  expect(v.rodou).toEqual([]); expect(estadoDoLume()).toMatchObject({ trabalhando: false, fim: { texto: "Oi!" } });
});
it("lembrete e música vão para a Ely sem gastar a triagem", async () => {
  const ely = vi.fn(async () => "Anotei.");
  expect((await atenderNoLume("me lembra de estudar às 8", { ely })).texto).toBe("Anotei."); expect(ely).toHaveBeenCalledWith("me lembra de estudar às 8"); expect(v.rodou).toEqual([]);
});
it("abre o GeoGuessr: abre o site, sem pesquisar", async () => {
  expect(await atenderNoLume("abre o GeoGuessr")).toEqual({ fim: "feito", texto: "Abri geoguessr.com." }); expect(v.aberto).toEqual(["https://geoguessr.com"]);
});
it("pedido torto: vai arrumado; com \"não\", o original vai junto", async () => {
  v.triar = async () => ({ tipo: "tela", pedido: "Aumente o zoom da página", resposta: "" }); await atenderNoLume("ta pequeno isso aumenta");
  expect(v.rodou.at(-1)!.pedido).toBe("Aumente o zoom da página");
  v.triar = async () => ({ tipo: "tela", pedido: "Responda o e-mail", resposta: "" }); await atenderNoLume("ela ta esperando resposta mas nao manda");
  expect(v.rodou.at(-1)!.pedido).toBe("ela ta esperando resposta mas nao manda (ou seja: Responda o e-mail)");
});
it("sem cérebro para entender, tenta fazer do jeito que veio", async () => { await atenderNoLume("isso aqui ta estranho"); expect(v.rodou.at(-1)!.pedido).toBe("isso aqui ta estranho"); });
it("parou no meio: \"continua\" retoma com o que já foi feito, \"tenta de novo\" recomeça", async () => {
  v.passo = "Abrindo o formulário"; v.fim = { fim: "parado", texto: "Você mexeu no mouse" };
  await pedirAoLume("preenche o formulário da escola"); await atenderNoLume("continua");
  expect(v.rodou.at(-1)).toEqual({ pedido: "preenche o formulário da escola", feitos: ["Abrindo o formulário"] });
  await atenderNoLume("tenta de novo"); expect(v.rodou.at(-1)).toEqual({ pedido: "preenche o formulário da escola", feitos: undefined });
});
it("Parar enquanto ele pensa: não mexe em nada", async () => {
  v.triar = async () => { pararLume(); return { tipo: "tela", pedido: "x", resposta: "" }; };
  expect((await atenderNoLume("isso aqui ta estranho")).fim).toBe("parado"); expect(v.rodou).toEqual([]);
});

it("várias coisas: a tela com ele, a música com a Ely, e o fim conta as duas", async () => {
  const ely = vi.fn(async () => "Tocando Numb.");
  const r = await atenderNoLume("escreve oi nesse campo e depois coloca uma música", { ely });
  expect(v.rodou.map((x) => x.pedido)).toEqual(["escreve oi nesse campo"]); expect(ely).toHaveBeenCalledWith("coloca uma música");
  expect(r).toEqual({ fim: "feito", texto: "Feito. Tocando Numb." });
});
it("\"e depois…\" no meio entra na fila; correção continua sendo correção", async () => {
  const feito = pedirAoLume("escreve oi nesse campo"); expect((await pedirAoLume("e depois clica em salvar")).texto).toContain("anotei");
  await feito; expect(v.rodou.map((x) => x.pedido)).toEqual(["escreve oi nesse campo", "clica em salvar"]);
});
it("parou na segunda parte: \"continua\" não refaz a primeira", async () => {
  let n = 0; Object.defineProperty(v, "fim", { configurable: true, get: () => (++n === 2 ? { fim: "parado", texto: "Você mexeu no mouse" } : { fim: "feito", texto: "Feito." }), set: () => {} });
  expect((await pedirAoLume("escreve oi nesse campo, depois clica em salvar e depois fecha a janela")).texto).toContain("Faltou: clica em salvar e fecha a janela");
  v.rodou = []; await pedirAoLume("continua");
  expect(v.rodou.map((x) => x.pedido)).toEqual(["clica em salvar", "fecha a janela"]);
  Object.defineProperty(v, "fim", { configurable: true, writable: true, value: { fim: "feito", texto: "Feito." } });
});
it("jogo em tela cheia: o pedido vai inteiro para o menu dele, sem abrir programa", async () => {
  v.jogo = { cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite", preso: false };
  await pedirAoLume("Entra no vestuário e equipa a skin do Thor."); expect(v.rodou.map((x) => x.pedido)).toEqual(["Entra no vestuário e equipa a skin do Thor."]); expect(v.aberto).toEqual([]);
});
it("jogo aberto e pedido misturado: o menu primeiro, o outro programa só com o ok", async () => {
  v.jogo = { cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite", preso: false };
  const motivos: string[] = [], com = (sim: boolean) => ({ aoPerguntar: (m: string) => { motivos.push(m); setTimeout(() => responderAoLume(sim), 5); } }) as never;
  const r = await pedirAoLume("entra no vestiário, equipa a skin do Thor e depois abre o youtube", com(true));
  expect(v.rodou.map((x) => x.pedido)[0]).toBe("entra no vestiário, equipa a skin do Thor"); expect(motivos).toHaveLength(1); expect(motivos[0]).toContain("youtube"); expect(r.fim).toBe("feito"); expect(v.rodou.length > 1 || v.aberto.length > 0).toBe(true);
  v.rodou = []; v.aberto = []; const n = await pedirAoLume("equipa a skin do Thor e depois abre o youtube", com(false));
  expect(v.rodou.map((x) => x.pedido)).toEqual(["equipa a skin do Thor"]); expect(v.aberto).toEqual([]); expect(n.texto).toContain("youtube");
});
it("jogo em tela cheia e pedido de outra coisa: pergunta antes, e o não vale", async () => {
  v.jogo = { cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite", preso: false };
  let motivo = ""; const r = await pedirAoLume("abre a calculadora", { aoPerguntar: (m: string) => { motivo = m; setTimeout(() => responderAoLume(false), 5); } } as never);
  expect(motivo).toContain("Fortnite"); expect(r.fim).toBe("parado"); expect(v.rodou).toEqual([]);
});
it("sabe da janela da frente ao entender, avisa que é jogo, e música não espera por isso", async () => {
  v.triar = async () => ({ tipo: "conversa", pedido: "", resposta: "Oi!" });
  v.jogo = { cobre: false, processo: "notepad", titulo: "Lista - Bloco", preso: false }; await atenderNoLume("isso aqui ta certo"); expect(v.janelas).toEqual(["Lista - Bloco"]);
  v.jogo = { cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite", preso: false }; await atenderNoLume("isso aqui ta certo"); expect(v.janelas[1]).toContain("Fortnite (jogo em tela cheia");
  const antes = v.ligou; await atenderNoLume("coloca uma música", { ely: async () => "Tocando." }); expect(v.ligou).toBe(antes);
});
it("no jogo: recusou sair, e \"continua\" pergunta só pelo que faltou", async () => {
  v.jogo = { cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite", preso: false };
  const motivos: string[] = [], com = (sim: boolean) => ({ aoPerguntar: (m: string) => { motivos.push(m); setTimeout(() => responderAoLume(sim), 5); } }) as never;
  await pedirAoLume("equipa a skin do Thor e depois abre o youtube", com(false)); v.rodou = [];
  await pedirAoLume("continua", com(true));
  expect(v.rodou.map((x) => x.pedido)).not.toContain("equipa a skin do Thor"); expect(motivos).toHaveLength(2); expect(v.rodou.length + v.aberto.length).toBeGreaterThan(0);
});
it("no jogo: música no meio do pedido vai para a Ely", async () => {
  v.jogo = { cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite", preso: false };
  const ely = vi.fn(async () => "Tocando Numb."); await pedirAoLume("equipa a skin do Thor e toca uma música", { ely });
  expect(v.rodou.map((x) => x.pedido)).toEqual(["equipa a skin do Thor"]); expect(ely).toHaveBeenCalledWith("toca uma música");
});
it("pesquisa que abriu atrás de outra janela: o navegador vem para a frente", async () => {
  v.jogo = null as never; v.url = ""; v.depois = "https://www.google.com/search?q=x"; v.trouxe = []; v.abertas = [{ h: 5, processo: "explorer", frente: true }, { h: 7, processo: "chrome", frente: false }];
  await pedirAoLume("pesquisa a capital da austrália no google e me fala"); v.abertas = []; v.depois = "";
  expect(v.trouxe).toEqual([7]);
});
it("conta sem falar na Calculadora: responde na hora, sem abrir nada nem pensar", async () => {
  v.jogo = null as never; const r = await pedirAoLume("quanto é 15% de 240 e multiplica por 3");
  expect(r.fim).toBe("feito"); expect(r.texto).toContain("108"); expect(v.aberto).toEqual([]);
});
it("tarefas seguidas: \"e o YouTube também\" vale o pedido de antes, sem pensar", async () => {
  v.jogo = null as never; await atenderNoLume("abre o github"); v.aberto = [];
  const r = await atenderNoLume("e o youtube também");
  expect(r.fim).toBe("feito"); expect(v.aberto.concat(v.rodou.map((x) => x.pedido)).join(" ")).toMatch(/youtube/i);
});
