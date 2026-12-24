import { execFile } from "node:child_process";
import { app, globalShortcut, screen } from "electron";
import { getConfig, gravarCofre, lerCofre } from "./config";
import { fichaParaUsar, limparFicha, limparSenhas, senhaPara } from "../services/lume/cofre";
import { quemOcupaGpu } from "../services/gpuGuard";
import { emJogo } from "../services/modoJogo";
import { localizar, pensar, ver } from "../services/lume/cerebro";
import { jogar } from "../services/lume/jogos/jogar";
import { abrirFoto, folha, motor, pedaco } from "../services/lume/jogos/olhos";
import { dicaDeJogo, jogoDoPedido, NOME_DO_JOGO } from "../services/lume/jogos/pedido";
import { acharEnsinada, descreverPasso, juntarEventos, limparEnsinadas, pediuParaEnsinar, pediuSoMostrar, type Ensinada, type Evento } from "../services/lume/ensino";
import { MaosDoWindows } from "../services/lume/maos";
import { abrirNoCelular, MaosDoCelular, perigoNoCelular, semDizerCelular, soAbrir, type Entrega, type Resposta } from "../services/lume/maosDoCelular";
import { ehTarefaDoLume } from "../services/lume/ponte";
import { abrir, atalho } from "../services/lume/rapido";
import { msDoCursor } from "../services/lume/regras";
import { rodar } from "../services/lume/tarefa";
import type { Elemento, Fim, OpcoesDaTarefa, Passo } from "../services/lume/tipos";
import { abrirCamada, areaDaCamada, enviarAoLume, protegerCamada } from "./lumeCamada";
import { abrirJanelaDoLume, devolverJanela, recolherJanela } from "./lumeJanela";

/**
 * O Lume no ELYSIUM (24/12): usa o mouse e o teclado para fazer o que foi pedido, com o cursor
 * fazendo o caminho e o texto saindo letra por letra. Uma tarefa por vez. O programa das mãos só
 * existe enquanto ela dura.
 *
 * Para na hora: Esc, o botão Parar, mexer no mouse, um pedido novo.
 */

/** Bancos e guardadores de senha: ele não vê, não fotografa e não toca. O dono soma os dele nos Ajustes. */
export const SEMPRE_BLOQUEADOS = [
  "keepass", "keepassxc", "bitwarden", "1password", "lastpass", "dashlane", "proton pass",
  "nubank", "itau", "bradesco", "santander", "banco do brasil", "caixa economica", "internet banking", "banco inter", "c6 bank",
  "picpay", "mercado pago", "pagbank", "btg pactual", "xp investimentos", "neon", "binance", "paypal",
];

export interface PassoVisto { texto: string; em: number }
export interface EstadoDoLume { trabalhando: boolean; pedido: string; agora: string; passos: PassoVisto[]; pergunta: string; confirma: string; fim: Fim | null; gravando?: boolean; /** A tarefa é nos apps do celular. */ celular?: boolean }
let estado: EstadoDoLume = { trabalhando: false, pedido: "", agora: "", passos: [], pergunta: "", confirma: "", fim: null };
const ouvintes = new Set<(e: EstadoDoLume) => void>();
export const estadoDoLume = (): EstadoDoLume => estado;
export function aoMudarLume(fn: (e: EstadoDoLume) => void): () => void { ouvintes.add(fn); return () => { ouvintes.delete(fn); }; }
function mudar(p: Partial<EstadoDoLume>): void {
  estado = { ...estado, ...p };
  if (!estado.celular) enviarAoLume("lume:tarefa", estado);
  noCelular?.avisar();
  for (const f of ouvintes) { try { f(estado); } catch { /* quem ouve não derruba a tarefa */ } }
}

let tarefa: AbortController | null = null, maos: MaosDoWindows | MaosDoCelular | null = null, noCelular: MaosDoCelular | null = null;
let resposta: ((v: string | boolean | null) => void) | null = null;
let recados: string[] = [];
const conversa: { de: string; texto: string }[] = [];

let programas: Promise<string[]> | null = null;
/** Os nomes do menu Iniciar, para abrir direto. Lidos uma vez, logo depois da abertura. */
export function programasDoIniciar(): Promise<string[]> {
  return programas ??= new Promise((ok) => {
    execFile("powershell.exe", ["-NoProfile", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8; (Get-StartApps).Name"], { windowsHide: true, encoding: "utf8", timeout: 20_000 },
      (e, s) => { if (e) programas = null; ok(e ? [] : s.split(/\r?\n/).filter(Boolean)); });
  });
}

export function pararLume(): void {
  if (gravador) { terminarDeEnsinar(); return; }
  if (!tarefa) return;
  tarefa.abort();
  maos?.pedir("parar").catch(() => {});
  resposta?.(null);
}
/** O que ele disse durante a tarefa: responde à pergunta aberta ou corrige o caminho. */
export function recadoAoLume(texto: string): boolean {
  if (!tarefa || !texto.trim()) return false;
  if (resposta && estado.pergunta) resposta(texto.trim());
  else recados.push(texto.trim().slice(0, 500));
  return true;
}
export function responderAoLume(sim: boolean): boolean {
  if (!resposta || !estado.confirma) return false;
  resposta(sim);
  return true;
}
const esperar = <T extends string | boolean>(): Promise<T | null> => new Promise((r) => { resposta = (v) => { resposta = null; mudar({ pergunta: "", confirma: "" }); r(v as T | null); }; });

const ligarEsc = (): void => { try { globalShortcut.register("Escape", pararLume); } catch { /* outro programa usa */ } };

/** O passo na coordenada da camada: de onde sai, onde chega e o contorno do alvo. */
function desenhar(p: (Passo & { ritmo?: number }) | null): void {
  if (!p) { enviarAoLume("lume:desenho", null); return; }
  const a = areaDaCamada() ?? { x: 0, y: 0 }, c = screen.getCursorScreenPoint(), de = { x: c.x - a.x, y: c.y - a.y };
  if (p.x == null || p.y == null) {
    enviarAoLume("lume:desenho", { teclado: true, de, ritmo: p.ritmo, texto: p.acao === "escrever" ? p.texto : p.acao === "tecla" ? `Tecla ${p.tecla}` : p.fala });
    return;
  }
  const q = p.caixa ?? { l: p.x - 24, t: p.y - 24, w: 48, h: 48 };
  const r = screen.screenToDipRect(null, { x: Math.round(q.l), y: Math.round(q.t), width: Math.round(q.w), height: Math.round(q.h) }), z = screen.screenToDipPoint({ x: p.x, y: p.y });
  enviarAoLume("lume:desenho", { x: z.x - a.x, y: z.y - a.y, l: r.x - a.x, t: r.y - a.y, w: r.width, h: r.height, de, texto: (p.fala || p.alvo || "Aqui").slice(0, 90) });
}

export interface OpcoesDoPedido {
  /** Falso = outro pedido tomou a vez. */
  vale?: () => boolean;
  aoPerguntar?: (texto: string) => void;
  /** As mãos do celular: a tarefa é na tela de lá e nada aparece no PC. */
  celular?: MaosDoCelular;
}

// ── Ensinar e repetir ─────────────────────────────────────────────────────────────────────
let gravador: MaosDoWindows | null = null, nomeDaAula = "", eventos: Evento[] = [];
export const ensinadas = (): Ensinada[] => limparEnsinadas(lerCofre("lumeTarefas"));
const guardarEnsinadas = (l: Ensinada[]): Ensinada[] => { const x = limparEnsinadas(l); gravarCofre("lumeTarefas", x); return x; };
export const ehEnsinada = (texto: string): boolean => !!acharEnsinada(texto, ensinadas());

/** Começa a ver o que ele faz. Parar termina e guarda. */
export function comecarAEnsinar(nome = ""): Fim {
  if (process.platform !== "win32") return { fim: "erro", texto: "O Lume só funciona no Windows." };
  if (tarefa || gravador) return { fim: "erro", texto: "Termine primeiro o que estou fazendo." };
  const g = gravador = new MaosDoWindows();
  nomeDaAula = nome; eventos = [];
  g.ligar();
  recolherJanela(); abrirCamada();
  mudar({ trabalhando: true, gravando: true, pedido: nome || "Tarefa nova", agora: "Faça do seu jeito. Aperte Parar quando acabar", passos: [], pergunta: "", confirma: "", fim: null });
  const ficha = fichaParaUsar(limparFicha(lerCofre("meusDados")));
  void (async () => {
    try {
      await g.pedir("gravar", { ignorar: process.pid, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados] });
      const inicio = Date.now();
      while (gravador === g && Date.now() - inicio < 15 * 60_000) {
        const { eventos: e } = await g.pedir<{ eventos: Evento[] }>("gravado", { max: 1500 });
        if (!e.length) continue;
        eventos.push(...e);
        const passos = juntarEventos(eventos, ficha);
        mudar({ passos: passos.map((p) => ({ texto: descreverPasso(p), em: Date.now() })), agora: passos.length ? `${passos.length} ${passos.length === 1 ? "passo" : "passos"}. Parar para guardar` : estado.agora });
      }
      if (gravador === g) terminarDeEnsinar();
    } catch (e) { if (gravador === g) { gravador = null; g.fechar(); devolverJanela(); mudar({ trabalhando: false, gravando: false, agora: "", fim: { fim: "erro", texto: `Não consegui gravar: ${(e as Error).message}` } }); } }
  })();
  return { fim: "feito", texto: "Pode fazer. Estou vendo e guardo os passos quando você apertar Parar." };
}
function terminarDeEnsinar(): void {
  const g = gravador; if (!g) return;
  gravador = null;
  void g.pedir<{ eventos: Evento[] }>("gravar_fim").catch(() => ({ eventos: [] as Evento[] })).then((r) => {
    g.fechar();
    const todos = [...eventos, ...r.eventos], passos = juntarEventos(todos, fichaParaUsar(limparFicha(lerCofre("meusDados"))));
    let fim: Fim = { fim: "parado", texto: "Não vi nenhum passo, então não guardei nada." };
    if (passos.length) {
      const nome = nomeDaAula || `Tarefa ${ensinadas().length + 1}`, id = `t${Date.now().toString(36)}`;
      try {
        guardarEnsinadas([{ id, nome, passos, em: Date.now() }, ...ensinadas().filter((t) => t.nome.toLowerCase() !== nome.toLowerCase())]);
        fim = { fim: "feito", texto: `Aprendi "${nome}" com ${passos.length} ${passos.length === 1 ? "passo" : "passos"}${todos.some((e) => e.que === "pulou") ? ". O que você fez em programa bloqueado ficou de fora" : ""}. Confira a lista e peça pelo nome.` };
      } catch (e) { fim = { fim: "erro", texto: (e as Error).message }; }
    }
    eventos = [];
    mudar({ trabalhando: false, gravando: false, agora: "", fim });
    if (fim.fim === "feito") abrirJanelaDoLume(true); else devolverJanela();
  });
}
/** A lista, mudar nome e passos, apagar. */
export function tarefasEnsinadas(op?: { apagar?: unknown; salvar?: unknown }): { id: string; nome: string; passos: { texto: string; escreve: string | null }[] }[] {
  let l = ensinadas();
  if (typeof op?.apagar === "string") l = guardarEnsinadas(l.filter((t) => t.id !== op.apagar));
  if (op?.salvar && typeof op.salvar === "object") {
    const s = op.salvar as { id?: unknown; nome?: unknown; tirar?: unknown; textos?: Record<string, unknown> };
    l = guardarEnsinadas(l.map((t) => t.id !== s.id ? t : { ...t, nome: typeof s.nome === "string" && s.nome.trim() ? s.nome : t.nome,
      passos: t.passos.map((p, i) => (p.acao === "escrever" && p.texto !== "{{senha}}" && typeof s.textos?.[i] === "string" ? { ...p, texto: s.textos[i] as string } : p)).filter((_p, i) => i !== s.tirar || t.passos.length === 1) }));
  }
  return l.map((t) => ({ id: t.id, nome: t.nome, passos: t.passos.map((p) => ({ texto: descreverPasso(p), escreve: p.acao === "escrever" && p.texto !== "{{senha}}" ? p.texto ?? "" : null })) }));
}

/** O jogo está aberto: joga. Não está: o Lume abre e tenta mais uma vez. */
async function jogarNaTela(q: NonNullable<ReturnType<typeof jogoDoPedido>>, d: OpcoesDaTarefa): Promise<Fim> {
  const o = { ...d, ver, abrirFoto, folha, pedaco, motor }, r = await jogar(q, o); if (r) return r;
  const nome = NOME_DO_JOGO[q.jogo];
  const a = await rodar({ ...d, pedido: `Pedido dele: "${d.pedido}". Por enquanto só abra o jogo (${nome}) no navegador ou no programa, contra o computador ou sozinho, e comece uma partida nova. Se já está aberto, só feche o aviso, a ajuda ou a propaganda que tampa e role até o tabuleiro aparecer inteiro; aviso de cookies, escolha recusar ou só o essencial. Conclua assim que o tabuleiro ou a mesa aparecer inteiro na tela. Não faça nenhuma jogada, não crie conta e não aposte dinheiro.` });
  if (a.fim !== "feito") return a;
  return await jogar(q, o) ?? { fim: "erro", texto: `Não achei o ${nome} na tela. Deixe o jogo aberto na frente, com o tabuleiro inteiro aparecendo, e peça de novo.` };
}

/** Faz o pedido na tela. Se já há uma tarefa, o texto vira um recado para ela. */
export async function pedirAoLume(pedido: string, o: OpcoesDoPedido = {}): Promise<Fim> {
  if (recadoAoLume(pedido)) return { fim: "feito", texto: "Certo, anotei e continuo." };
  if (process.platform !== "win32") return { fim: "erro", texto: "O Lume só funciona no Windows." };
  if (gravador) return { fim: "erro", texto: "Estou vendo você me ensinar. Aperte Parar para guardar e me peça de novo." };
  const cel = o.celular ?? null, aula = pediuParaEnsinar(pedido), ensinada = aula || cel ? null : acharEnsinada(pedido, ensinadas()), mostrar = !ensinada && pediuSoMostrar(pedido);
  if (cel && (aula || mostrar)) return { fim: "erro", texto: "Ensinar e só mostrar funcionam na tela do PC por enquanto. No celular eu faço o pedido direto." };
  if (aula) return comecarAEnsinar(aula.nome);
  const cfg = getConfig(), meu = tarefa = new AbortController(), t0 = Date.now();
  recados = [];
  mudar({ trabalhando: true, pedido, agora: "Olhando a tela", passos: [], pergunta: "", confirma: "", fim: null, celular: !!cel });
  if (!cel) {
    recolherJanela();
    abrirCamada();
    protegerCamada(true); // a camada não entra na foto que vai para o cérebro
    ligarEsc();
  }
  const m = maos = cel ?? new MaosDoWindows();
  if (m instanceof MaosDoWindows) m.ligar();
  const nomes = programasDoIniciar();
  const lerArea = async (alvo: string, unico: (els: Elemento[], alvo: string) => Elemento | null) => {
    const { elementos } = await m.pedir<{ elementos: Elemento[] }>("area");
    return { elementos, coberto: !!unico(elementos, alvo)?.coberto };
  };
  const vigia = setInterval(() => { if ((o.vale && !o.vale()) || cel?.sumiu) pararLume(); }, 120);
  // Jogo em tela cheia na frente: não disputa o mouse. A leitura demora; a tarefa já vai andando.
  let jogando = false; const jogo = ensinada ? null : jogoDoPedido(pedido);
  if (!jogo && !cel) void emJogo().then((v) => { if (v && tarefa === meu) { jogando = true; pararLume(); } });
  let primeiro = 0, r: Fim;
  try {
    const d: OpcoesDaTarefa = {
      pedido, conversa: conversa.slice(-6), maos: m, sinal: meu.signal, pid: process.pid, cor: cfg.lumeCor, ms: msDoCursor(cfg.lumeVelocidade),
      bloqueados: [...SEMPRE_BLOQUEADOS, ...cfg.lumeBloqueados], ficha: fichaParaUsar(limparFicha(lerCofre("meusDados"))), senha: (onde) => senhaPara(limparSenhas(lerCofre("lumeSenhas")), onde),
      celular: !!cel, perigo: cel ? perigoNoCelular : undefined,
      atalho: async (janela) => { if (!cel) return atalho(pedido, janela, lerArea, await nomes); const q = soAbrir(pedido); return q ? abrirNoCelular(cel, q) : null; },
      abrir: async (nome) => (cel ? abrirNoCelular(cel, nome) : abrir(nome, lerArea, await nomes)),
      icones: async () => cel ? [] : (await m.pedir<{ elementos: Elemento[] }>("area")).elementos.map((e) => e.nome),
      ocupado: async () => { const q = await quemOcupaGpu(); return q ? `${q} está usando a placa de vídeo.` : ""; },
      pensar, localizar,
      recados: () => recados.splice(0), mostrar, ensinada,
      avisar: (evento, d) => {
        if (evento === "estado") mudar({ agora: String(d ?? "").slice(0, 160) || estado.agora });
        else if (evento === "passo") {
          if (!primeiro) primeiro = Date.now() - t0;
          const texto = String((d as { texto?: string })?.texto ?? "").slice(0, 160);
          if (mostrar) o.aoPerguntar?.(texto);
          mudar({ agora: texto, passos: [...estado.passos, { texto, em: Date.now() }].slice(-60) });
        }
      },
      confirmar: (motivo) => { mudar({ confirma: motivo }); o.aoPerguntar?.(motivo); return esperar<boolean>(); },
      perguntar: (texto) => { mudar({ pergunta: texto }); o.aoPerguntar?.(texto); return esperar<string>(); },
      liberarPonto: async (x, y) => { if (cel) return; const p = screen.screenToDipPoint({ x, y }), a = areaDaCamada() ?? { x: 0, y: 0 }; enviarAoLume("lume:liberar", { x: p.x - a.x, y: p.y - a.y }); },
      desenhar: cel ? () => {} : desenhar,
      semEsc: async (tecla, fn) => {
        const e = !cel && tecla.split("+").includes("esc");
        if (e) globalShortcut.unregister("Escape");
        try { return await fn(); } finally { if (e && tarefa === meu) ligarEsc(); }
      },
    };
    const dica = jogo || ensinada || mostrar ? "" : dicaDeJogo(pedido);
    r = jogo ? await jogarNaTela(jogo, d) : await rodar(dica ? { ...d, pedido: pedido + dica } : d);
    if (dica && r.fim !== "parado") r = { ...r, texto: `${r.texto} Esse jogo eu não treinei: foi uma tentativa.` };
  } catch (e) {
    r = { fim: "erro", texto: `Não consegui: ${e instanceof Error ? e.message : String(e)}` };
  } finally {
    clearInterval(vigia);
    if (!cel) globalShortcut.unregister("Escape");
    m.fechar();
    if (tarefa === meu) { tarefa = null; maos = null; resposta = null; }
    if (!cel) { desenhar(null); protegerCamada(false); devolverJanela(); }
  }
  if (jogando) r = { fim: "parado", texto: "Tem um jogo em tela cheia, então não mexi no mouse. Me peça de novo quando sair dele." };
  conversa.push({ de: "Usuário", texto: pedido }, { de: "Lume", texto: r.texto });
  conversa.splice(0, Math.max(0, conversa.length - 12));
  mudar({ trabalhando: false, agora: "", fim: r });
  console.log(`[lume] ${r.fim} em ${Date.now() - t0} ms, ${estado.passos.length} passo(s), primeiro em ${primeiro} ms`);
  return r;
}

/**
 * O celular fala com o Lume por aqui. `comecar`: uma tarefa nos apps dele; responde `{ id }`, ou
 * `{ lume: false }` quando é conversa. Depois ele volta com o `id` e as respostas até vir o `fim`.
 */
export async function visitaDoCelular(p: Record<string, unknown>): Promise<{ id: string } | { lume: false } | { erro: string } | Entrega> {
  const pedido = typeof p.comecar === "string" ? semDizerCelular(p.comecar).slice(0, 2000) : "";
  if (pedido) {
    if (tarefa || gravador) return { erro: "Estou no meio de outra tarefa. Pare aquela ou espere terminar." };
    if (p.decidir === true && !ehTarefaDoLume(pedido)) return { lume: false };
    const cel = noCelular = new MaosDoCelular();
    void pedirAoLume(pedido, { celular: cel }).then((fim) => { if (estado.fim !== fim) mudar({ trabalhando: false, celular: true, fim }); });
    return { id: cel.id };
  }
  const cel = noCelular;
  if (!cel || p.id !== cel.id) return { cmds: [], estado: { agora: "", pergunta: "", confirma: "" }, fim: { fim: "parado", texto: "Parei." } };
  const respostas = Array.isArray(p.respostas) ? (p.respostas as Resposta[]).filter((r) => r && typeof r.n === "number").slice(0, 50) : [];
  return cel.visita(respostas, () => ({ estado: { agora: estado.agora, pergunta: estado.pergunta, confirma: estado.confirma }, fim: estado.trabalhando ? null : estado.fim }));
}

app.on("before-quit", () => pararLume());
