import { describe, expect, it, vi } from "vitest";
import { abrirNoCelular, chaveNoCelular, fazerNoCelular, gestoNoCelular, MaosDoCelular, perigoNoCelular, semDizerCelular, soAbrir, telaDaChave, type Entrega } from "../src/services/lume/maosDoCelular";
import { dividir } from "../src/services/lume/partes";
import { pesquisaDireta } from "../src/services/lume/rapido";
import { rodar } from "../src/services/lume/tarefa";
import type { Janela, OpcoesDaTarefa, Rodada } from "../src/services/lume/tipos";

vi.mock("electron", () => ({}));

const ler = (fim: Entrega["fim"] = null) => () => ({ estado: { agora: "Pensando", pergunta: "", confirma: "" }, fim });

describe("as mãos no celular", () => {
  it("entrega a ordem a quem está esperando e devolve a resposta certa a cada uma", async () => {
    const m = new MaosDoCelular(), espera = m.visita([], ler(), 5000);
    const a = m.pedir("janela"), b = m.pedir("foto", { cobrir: [] });
    const v = await espera, todas = (await m.visita([], ler(), 10)).cmds;
    // A primeira visita leva o que havia; sem resposta, tudo vai de novo.
    expect(v.cmds[0].cmd).toBe("janela");
    expect(todas.map((c) => c.cmd)).toEqual(["janela", "foto"]);
    void m.visita([{ n: todas[1].n, ok: { jpg: "x" } }, { n: todas[0].n, erro: "não deu", parado: "toque" }, { n: 99, ok: 1 }], ler(), 5);
    await expect(b).resolves.toEqual({ jpg: "x" });
    await expect(a).rejects.toMatchObject({ message: "não deu", parado: "toque" });
  });
  it("mudou o andamento: responde na hora; fechou: quem esperava para e o fim chega", async () => {
    const m = new MaosDoCelular(), t = Date.now(), v = m.visita([], ler(), 5000);
    m.avisar(); await v; expect(Date.now() - t).toBeLessThan(500);
    const p = m.pedir("foto"); m.fechar();
    await expect(p).rejects.toMatchObject({ parado: "parar" });
    await expect(m.pedir("foto")).rejects.toThrow();
    expect((await m.visita([], ler({ fim: "feito", texto: "Pronto." }), 5000)).fim?.texto).toBe("Pronto.");
  });
  it("some quando o celular não volta", () => {
    vi.useFakeTimers(); const m = new MaosDoCelular();
    expect(m.sumiu).toBe(false); vi.advanceTimersByTime(41_000); expect(m.sumiu).toBe(true); vi.useRealTimers();
  });
});

describe("o que ele disse", () => {
  it("abre direto só quando é só abrir", () => {
    for (const [p, n] of [["abre o WhatsApp no meu celular", "WhatsApp"], ["Abra a calculadora.", "calculadora"], ["lume, abre pra mim o app do Classroom", "Classroom"], ["abre o Google Maps", "Google Maps"]]) expect(soAbrir(p), p).toBe(n);
    for (const p of ["abre o WhatsApp e manda oi", "abre a conversa do João", "abre o perfil do insta", "manda oi", "abre as configurações de som"]) expect(soAbrir(p), p).toBe("");
    expect(semDizerCelular("procura pizza no celular agora")).toBe("procura pizza agora");
  });
  it("ligar para alguém sempre pergunta; chave de ligar, não", () => {
    const p = { acao: "clicar", fala: "", arriscado: false } as const;
    for (const n of ["Ligar", "Chamada de vídeo", "Ligar para Ana", "Ligação de voz"]) expect(perigoNoCelular(p, n), n).not.toBe("");
    for (const n of ["Ligar o Wi-Fi", "Enviar", "Conversas"]) expect(perigoNoCelular(p, n), n).toBe("");
    expect(perigoNoCelular({ ...p, acao: "rolar" }, "Ligar")).toBe("");
  });
});

/** Um celular de mentira: dois apps, uma conversa. */
function celular() {
  const s = { app: "Tela inicial", campo: "", foco: false, toques: [] as string[], enviados: [] as string[] };
  const itens = () => (s.app === "Zap" ? [["Edit", "Mensagem", 500, 2200], ["Button", "Enviar", 1000, 2200], ["Button", "Ligar", 900, 100]] : [["Button", "Zap", 200, 800]]) as [string, string, number, number][];
  const janela = (): Janela => ({ titulo: s.app, processo: s.app, elementos: itens().map(([tipo, nome, x, y], i) => ({ id: i + 1, tipo, nome, x, y, l: x - 40, t: y - 40, w: 80, h: 80, ...(tipo === "Edit" ? { valor: s.campo, foco: s.foco } : {}) })) });
  const faz: Record<string, (d: Record<string, unknown>) => unknown> = {
    janela, foto: () => ({ jpg: "", mini: "", w: 1080, h: 2400 }), focado: () => (s.foco ? { nome: "Mensagem", tipo: "Edit", processo: s.app } : { nome: "", tipo: "Document", processo: s.app }),
    ponto: (d) => ({ nome: itens().find(([, , x, y]) => x === d.x && y === d.y)?.[1] ?? "" }),
    clicar: (d) => { const n = itens().find(([, , x, y]) => x === d.x && y === d.y)?.[1] ?? ""; s.toques.push(n); s.foco = n === "Mensagem"; if (n === "Enviar") { s.enviados.push(s.campo); s.campo = ""; } return {}; },
    escrever: (d) => { s.campo += String(d.texto); return {}; }, abrir: (d) => { if (!/zap/i.test(String(d.nome))) return {}; s.app = "Zap"; return { aberto: "Zap" }; },
  };
  return { s, faz };
}
async function fazer(pedido: string, rodadas: object[], op: Partial<OpcoesDaTarefa> = {}) {
  const { s, faz } = celular(), m = new MaosDoCelular(); let acabou = false;
  void (async () => { let r: { n: number; ok: unknown }[] = []; while (!acabou) { const v = await m.visita(r, ler(), 20); r = v.cmds.map((c) => ({ n: c.n, ok: faz[c.cmd]?.(c.dados) ?? {} })); } })();
  const perguntas: string[] = [], vistos: unknown[] = [];
  const r = await rodar({
    pedido, conversa: [], maos: m, sinal: new AbortController().signal, pid: 0, cor: "", ms: 0, celular: true, perigo: perigoNoCelular,
    atalho: async () => { const q = soAbrir(pedido); return q ? abrirNoCelular(m, q) : null; }, abrir: (n) => abrirNoCelular(m, n), icones: async () => [], ocupado: async () => "", avisar: () => {}, desenhar: () => {},
    pensar: async (d, _s, lerR) => { vistos.push(d); return lerR(JSON.stringify(rodadas.shift() ?? { passos: [{ acao: "concluir", fala: "Pronto." }] })) as Rodada; }, localizar: async () => null,
    confirmar: async (q) => { perguntas.push(q); return true; }, perguntar: async () => null, liberarPonto: async () => {}, semEsc: (_t, f) => f(), ...op,
  });
  acabou = true;
  return { r, s, perguntas, vistos };
}
describe("a tarefa inteira pelo celular", () => {
  it("só abrir: não pensa", async () => {
    const { r, s, vistos } = await fazer("abre o zap", []);
    expect(r).toEqual({ fim: "feito", texto: "Abri o Zap." }); expect(s.app).toBe("Zap"); expect(vistos).toHaveLength(0);
  });
  it("abre, escreve e pergunta antes de enviar", async () => {
    const { r, s, perguntas, vistos } = await fazer("abre o zap e manda oi", [{ passos: [{ acao: "abrir", texto: "zap", fala: "Abrindo o Zap" }] }, { passos: [{ acao: "escrever", id: 1, texto: "oi", fala: "" }] }, { passos: [{ acao: "clicar", id: 2, fala: "Enviando" }] }]);
    expect(r.fim).toBe("feito"); expect(s.enviados).toEqual(["oi"]); expect(perguntas).toEqual(['Clicar em "Enviar"']);
    expect((vistos[1] as { passos: string[]; celular: boolean }).passos[0]).toContain("abri o app Zap"); expect((vistos[1] as { celular: boolean }).celular).toBe(true);
  });
  it("não liga sem licença e não envia quando ele disse para não enviar", async () => {
    const a = await fazer("abre o zap e aperta ligar", [{ passos: [{ acao: "abrir", texto: "zap", fala: "" }] }, { passos: [{ acao: "clicar", id: 3, fala: "" }] }], { confirmar: async () => false });
    expect(a.r.fim).toBe("parado"); expect(a.s.toques).toEqual([]);
    const b = await fazer("abre o zap, escreve oi mas não envia", [{ passos: [{ acao: "abrir", texto: "zap", fala: "" }] }, { passos: [{ acao: "escrever", id: 1, texto: "oi", fala: "" }] }, { passos: [{ acao: "clicar", id: 2, fala: "" }] }]);
    expect(b.s.enviados).toEqual([]); expect(b.s.campo).toBe("oi");
  });
});

it("as chaves do celular: a ordem direta, e só para o que é chave", () => {
  const t = (p: string) => chaveNoCelular(p)?.acao ?? null;
  expect(["liga o wifi", "desliga o bluetooth do celular", "ativa o modo avião", "tira o modo escuro", "liga os dados móveis", "ativa o não perturbe", "brilho em 40%", "bota o brilho no máximo", "brilho em 0"].map(t))
    .toEqual(["chave_wifi_1", "chave_bluetooth_0", "chave_aviao_1", "chave_escuro_0", "chave_dados_1", "chave_silencio_1", "chave_brilho_40", "chave_brilho_100", "chave_brilho_1"]);
  for (const p of ["liga pra minha mãe", "liga a lanterna", "tira um print", "tira o som", "desliga o celular", "abre o wifi", "liga o wifi do vizinho"]) expect(t(p), p).toBeNull();
});
describe("o que o Android faz na hora", () => {
  const g = (t: string) => gestoNoCelular(t)?.acao ?? null;
  it("entende os pedidos do dia a dia", () => {
    expect(["volta", "vai pra tela inicial", "fecha o app", "abre os recentes", "puxa as notificações", "tira um print", "liga a lanterna no celular", "apaga a lanterna", "aumenta o volume", "volume no máximo", "bota o volume em 30%"].map(g))
      .toEqual(["voltar", "inicio", "inicio", "recentes", "notificacoes", "print", "lanterna", "sem_lanterna", "volume_mais", "volume_100", "volume_30"]);
    expect(g("abre as configurações de wi-fi")).toBe("ajustes_WIFI"); expect(g("abre as configurações de bluetooth no celular")).toBe("ajustes_BLUETOOTH");
  });
  it("o que não é isso segue o caminho de sempre", () => { for (const t of ["volta pro whatsapp", "abre o whatsapp", "tira um print e manda pra Ana", "abre as configurações do whatsapp", "liga pra minha mãe", "apaga a foto", "fecha a conta"]) expect(g(t), t).toBeNull(); expect(soAbrir("volta pro whatsapp")).toBe("whatsapp"); });
  it("APK antigo: não sabe a ordem, e o cérebro faz", async () => {
    expect(await fazerNoCelular({ pedir: async () => { throw new Error("o celular não conhece a ordem sistema"); } }, { acao: "print", fala: "x" })).toBeNull();
    expect((await fazerNoCelular({ pedir: async () => ({ feito: true }) as never }, { acao: "print", fala: "Tirei o print." }))?.fim).toBe("Tirei o print.");
  });
});
it("no celular: esperar, rolar e voltar para o início não passam pelo cérebro", async () => {
  expect(gestoNoCelular("bloqueia a tela")?.acao).toBe("bloquear"); expect(gestoNoCelular("bloqueia o pc")).toBeNull();
  expect(gestoNoCelular("volta pro início")?.acao).toBe("inicio"); expect(gestoNoCelular("desce mais um pouco")?.acao).toBe("rolar_baixo"); expect(gestoNoCelular("espera 10 segundos")?.acao).toBe("esperar_10000");
  const foi: string[] = [], maos = { pedir: async (c: string, d: Record<string, unknown> = {}) => { foi.push(`${c} ${d.passos ?? ""}`.trim()); return {} as never; } } as never;
  let ms = 0; expect((await fazerNoCelular(maos, gestoNoCelular("espera 10 segundos")!, async (x) => { ms = x; }))?.fim).toBe("Esperei 10 segundos."); expect(ms).toBe(10_000); expect(foi).toEqual([]);
  await fazerNoCelular(maos, gestoNoCelular("rola pra cima")!); expect(foi).toEqual(["rolar 5", "assentar"]);
  expect(dividir("liga a lanterna e desliga depois de 5 segundos").partes).toEqual(["liga a lanterna", "espera 5 segundos", "desliga a lanterna"]);
  expect(dividir("abre o whatsapp instagram e tiktok").partes).toEqual(["abre whatsapp", "abre instagram", "abre tiktok"]);
  expect(dividir("abre o google drive e o youtube").partes).toEqual(["abre o google drive", "abre o youtube"]);
  expect(dividir("abre a play store, procura duolingo e instala").partes).toEqual(["abre a play store", "procura duolingo", "instala"]);
  expect(pesquisaDireta("procura duolingo", "abre a play store")?.url).toContain("play.google.com/store/search?c=apps&q=duolingo");
});
it("chaves do Android abrem a tela certa; print, próximo reels e voltar saem na hora", () => {
  for (const [p, t] of [["liga o wifi", "WIFI"], ["desliga o bluetooth do celular", "BLUETOOTH"], ["ativa o modo avião", "AIRPLANE_MODE"], ["liga a localização", "LOCATION_SOURCE"]]) expect(telaDaChave(p), p).toBe(`ajustes_${t}`);
  for (const p of ["liga pra minha mãe", "liga a lanterna", "abre o wifi", "liga pro pedro"]) expect(telaDaChave(p), p).toBeNull();
  expect(gestoNoCelular("printa a tela")?.acao).toBe("print"); expect(gestoNoCelular("minimiza o insta")?.acao).toBe("inicio"); expect(gestoNoCelular("passa o reels")?.acao).toBe("rolar_baixo"); expect(gestoNoCelular("vai pro próximo reels")?.acao).toBe("rolar_baixo"); expect(gestoNoCelular("volta pro reels anterior")).toBeNull();
  expect(soAbrir("vai pro próximo reels")).toBe(""); expect(dividir("abre o insta, vê os stories da ana e volta").partes).toEqual(["abre o insta", "vê os stories da ana", "volta"]);
});
