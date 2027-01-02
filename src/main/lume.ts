import { powerSaveBlocker, app, globalShortcut, screen, shell } from "electron";
import { getConfig, gravarCofre, lerCofre } from "./config";
import { estaFalando, falar, interromperTudo } from "./fala";
import { fichaParaUsar, limparFicha, limparSenhas, senhaPara } from "../services/lume/cofre";
import { quemOcupaGpu } from "../services/gpuGuard";
import { emJogo } from "../services/modoJogo";
import { dicaNoJogo, ehJogoAberto, gastaNoJogo, mandouTirar, partesNoJogo, pedeOutraCoisa, type JanelaCheia } from "../services/lume/jogoAberto";
import { aquecerCerebro, acharValor, localizar, pensar, triar, ver } from "../services/lume/cerebro";
import { jogar, type OpcoesDoJogo } from "../services/lume/jogos/jogar";
import { abrirFoto, folha, motor, pedaco } from "../services/lume/jogos/olhos";
import { COMO_SOLO, dicaDeJogo, falaDeJogo, jogoDaConversa, jogoDaTela, jogoDoPedido, naoAbraOutra, NOME_DO_JOGO, querSolo, VALE_PONTOS, type NomeDoJogo } from "../services/lume/jogos/pedido";
import { acharEnsinada, descreverPasso, juntarEventos, limparEnsinadas, pediuParaEnsinar, pediuSoMostrar, type Ensinada, type Evento } from "../services/lume/ensino";
import { MaosDoWindows } from "../services/lume/maos";
import { Saidas } from "../services/lume/saidas";
import { abrirNoCelular, chaveNoCelular, fazerNoCelular, gestoNoCelular, MaosDoCelular, motivoDoCelular, pedeCuidado, pedeNoPc, pedeSom, perigoNoCelular, pesquisarNoCelular, queixaDoCelular, semDizerCelular, semDizerPc, siteNoPedido, soAbrir, tarefaDoCelular, telaDaChave, type Entrega, type Resposta } from "../services/lume/maosDoCelular";
import { ehDaEly, ehTarefaDoLume, parteDaEly } from "../services/lume/ponte";
import { abrirConversa, conversaPedida, limparContatos, musicaPedida, tocarNoSpotify } from "../services/lume/diretoNoCelular";
import * as spotify from "../services/spotify";
import { loginDe } from "../services/lume/login";
import { acrescimo, comRestricao, contarParada, dividir, emPartes, listaDasPartes, oMotivo, opcoesDaPergunta, paraContinuar, type Feita, type ParteDaLista } from "../services/lume/partes";
import { pedidoDeArquivo } from "../services/lume/arquivos";
import { enxugar } from "../services/lume/fala";
import { acharPasta, fazerArquivo } from "../services/lume/fazerArquivo";
import { desfazerTarefa, guardarTarefa, podeDesfazer, voltaDa, type Escrito, type Registro, type Volta } from "../services/lume/historico";
import { gravarHistorico, lerHistorico } from "./lumeHistorico";
import { esconderDados, esconderNoTexto, porDados } from "../services/lume/ficha";
import { menuNoCelular, lugarDireto } from "../services/lume/navegador";
import { dicaDaQueixa, fazerGesto, gestoDeJanela, paginaDeAjustes, pastaComum, telaDoAjuste } from "../services/lume/janelas";
import { abrirPrograma, acharPrograma, ehNavegador, NAVEGADORES, programaCitado, type JanelaAberta } from "../services/lume/programas";
import { appsInstalados, abrirInstalado } from "../actions/appsInstalados";
import { acharNome } from "../services/acharApp";
import { acharSite, siteConhecido } from "../actions/sites";
import { semAcento } from "../services/texto";
import { guardar, naoEraIsso, pedidoInteiro, seguir, SEM_MEMORIA, type Memoria, type Seguida } from "../services/lume/seguida";
import { contaDe, contaNaCalculadora } from "../services/lume/conta";
import { abrir, atalho, entender, pesquisaDireta, temBusca } from "../services/lume/rapido";
import { msDoCursor } from "../services/lume/regras";
import { JANELA_DE_ADMINISTRADOR, rodar } from "../services/lume/tarefa";
import { acharCaminho, caminhoDireto, caminhoDe, dicaDoCaminho, juntarCaminho, limparCaminhos, perguntaParaPesquisar, type Caminho } from "../services/lume/caminhos";
import { entregasDaFala, pediuEntregas } from "../services/lume/escola";
import { criarLembreteComTarefa } from "../actions/memoryActions";
import { listarPorFiltro } from "../services/tarefas";
import { ehParticular, lugarDe, sugestoes, type Lugar } from "../services/lume/lugar";
import { juntarPalavras, type Lido } from "../services/lume/leitura";
import { paraDeVigiar, pedeVigia, PERGUNTA_DA_VIGIA, perguntaDaVigia, vigiar, type Vigia } from "../services/lume/vigiar";
import type { Atalho, Elemento, Fim, Foto, Mostrado, OpcoesDaTarefa, Passo } from "../services/lume/tipos";
import { abrirCamada, areaDaCamada, camadaVisivel, enviarAoLume, fecharCamada, lumeAoVivo, protegerCamada } from "./lumeCamada";
import type { Janela } from "../services/lume/tipos";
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

/** `voz`: é para falar no celular, que foi quem pediu. */
export interface PassoVisto { texto: string; em: number; voz?: true }
export interface EstadoDoLume { /** O que ele está esperando aparecer na tela, para avisar. */ vigias?: { id: string; condicao: string; em: number }[]; trabalhando: boolean; pedido: string; agora: string; passos: PassoVisto[]; pergunta: string; /** As respostas possíveis, quando dá para listar. */ opcoes?: string[]; confirma: string; fim: Fim | null; gravando?: boolean; /** Espera ele clicar no lugar que o Lume não achou. */ apontar?: boolean; /** Tocou num lugar da prévia, para o próximo pedido. */ mostrou?: boolean; /** A tarefa é nos apps do celular. */ celular?: boolean; /** Num pedido de várias coisas, em qual está. */ parte?: { de: number; total: number; texto: string; /** Todas, com o que já foi. */ lista: ParteDaLista[] } }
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
let resposta: ((v: string | boolean | Mostrado | null) => void) | null = null;
let mostrado: { x: number; y: number; em: number } | null = null;
let recados: string[] = [];
const conversa: { de: string; texto: string }[] = [];
/** O último pedido na tela, para "continua" e "tenta de novo"; `passos`, só quando ele não terminou. */
let ultimo: { em: number; cel: boolean; pedido: string; passos: string[] | null; memoria: Memoria; partes?: { fila: string[]; restricao: string; feitas: Feita[] } } | null = null;
/** "Agora fecha ele", "e o Spotify também": o pedido inteiro, enquanto o anterior ainda está fresco, e sem o "ô mano, tem como". */
const completo = (cru: string, cel: boolean): Seguida => { if (tarefa || dizContinua(cru)) return { pedido: cru }; const pedido = enxugar(cru, nomesLidos); return seguir(pedido, ultimo && ultimo.cel === cel && Date.now() - ultimo.em < 300_000 ? ultimo.memoria : SEM_MEMORIA, nomesLidos) ?? { pedido }; };
/** As partes do pedido de agora; "e depois abre o YouTube" entra no fim. */
let fila: string[] | null = null;
const CONTINUA = /^(?:(?:lume|agora|ta|ok|pode|vai|isso|mano|entao),? )*(?:continu[ae]r?|segue|retoma|termina|(?:(?:tenta|faz|vai) )?(de novo|outra vez))(?: (?:ai|agora|isso|por favor|de onde parou))?[.!]*$/;
const dizContinua = (t: string): RegExpExecArray | null => (ultimo ? CONTINUA.exec(semAcento(t).trim()) : null);
const fresco = (cel: boolean): boolean => !tarefa && !!ultimo && ultimo.cel === cel && Date.now() - ultimo.em < 300_000;
export const podeRetomar = (t: string): boolean => !!dizContinua(t) || !!ultimo && fresco(ultimo.cel) && naoEraIsso(t) !== null;
/** "Não era isso": volta o que der, esquece o caminho que levou ali e tenta de outro jeito. */
async function tentarOutro(disse: string, o: OpcoesDoPedido): Promise<Fim> {
  const u = ultimo!, reg = lerHistorico()[0], fez = u.cel ? "" : reg?.texto ?? "";
  if (!u.cel && reg && reg.pedido === u.pedido && podeDesfazer(reg)) await desfazerDoHistorico(reg.id);
  const errado = caminhos().filter((c) => c.em > u.em - 600_000); if (errado.length) gravarCofre("lumeCaminhos", caminhos().filter((c) => !errado.some((e) => e.app === c.app && e.pedido === c.pedido)));
  if (pedidoInteiro(disse)) return pedir(disse, o);
  return pedir(u.pedido, { ...o, outroJeito: [`Você já tentou este pedido e ele disse que NÃO era isso${fez ? ` (você respondeu: "${fez.slice(0, 160)}")` : ""}.`, disse && `Ele explicou: "${disse}".`, "Não repita o mesmo botão nem o mesmo lugar. Se a tela ficou no lugar errado, volte primeiro, e então faça de outro jeito."].filter(Boolean).join(" ") });
}

let nomesLidos: string[] = [];
/** Os nomes do menu Iniciar, para abrir direto. */
export async function programasDoIniciar(): Promise<string[]> {
  const l = nomesLidos = (await appsInstalados().catch(() => [])).map((a) => a.nome);
  nomesDoPc = l.filter((n) => n.length < 22 && !/\d|windows|microsoft|console/i.test(n)).slice(0, 26);
  return l;
}

/** O que ele costuma dizer aqui, para a transcrição não trocar os nomes: jogos, sites e os programas deste PC. */
let nomesDoPc: string[] = [];
export const nomesDoLume = (): string[] => ["Lume", "GeoGuessr", "OpenGuessr", "GG Poker", "Chess.com", "Lichess", "single player", "GitHub", "YouTube", "Instagram", "WhatsApp", "Discord", "TikTok", ...nomesDoPc];

/** Quem mandou parar, para o registro. */
let quemParou = "";
/** `id`: a tarefa do celular que ele mandou parar. O aviso atrasado de uma que já acabou não derruba a de agora. */
export function pararLume(p?: { id?: unknown; motivo?: unknown }): void {
  if (typeof p?.id === "string" && p.id && p.id !== (estado.celular ? noCelular?.id : "")) return;
  const motivo = motivoDoCelular(p?.motivo); pararPor(motivo ? `celular (${motivo})` : "botão");
}
function pararPor(quem: string): void {
  if (gravador) { terminarDeEnsinar(); return; }
  if (!tarefa) return;
  if (!tarefa.signal.aborted) quemParou = quem;
  const primeira = !tarefa.signal.aborted;
  tarefa.abort();
  maos?.pedir("parar").catch(() => {});
  resposta?.(null);
  if (primeira) soltarSeTravar(tarefa, maos);
}
const saidas = new Saidas<Fim>(), soltas = new WeakSet<AbortController>();
/** Parar sempre devolve a cápsula a ele: o que não largou em 2,5 s (6 s no celular) fica para trás. */
function soltarSeTravar(meu: AbortController, m: MaosDoWindows | MaosDoCelular | null): void {
  setTimeout(() => {
    if (tarefa !== meu) return;
    console.warn("[lume] não largou sozinho: soltei");
    soltas.add(meu);
    if (m instanceof MaosDoWindows) m.matar();
    if (prontas) { prontas.matar(); prontas = null; }
    tarefa = null; maos = null; resposta = null; fila = null;
    globalShortcut.unregister("Escape");
    desenhar(null); protegerCamada(false); devolverJanela();
    const fim: Fim = { fim: "parado", texto: "Parei." };
    mudar({ trabalhando: false, agora: "", pergunta: "", confirma: "", opcoes: undefined, apontar: false, fim });
    saidas.soltar(fim);
  }, m instanceof MaosDoCelular ? 6000 : 2500);
}
const PARAR = /^(?:nao, |(?:lume|ely|ei|oi|ok|mano),? )*(?:para|pare|parar|chega|cancela|cancele|pode parar|para (?:tudo|com isso|de jogar))(?:,? (?:lume|ely|agora|ai|ja|por favor|tudo))*$/;
/** "Para", "chega", "Lume, cancela": ordem de parar, e não uma correção. Pura. */
export const mandouParar = (t: string): boolean => PARAR.test(semAcento(t).toLowerCase().replace(/[.!…]+$/, "").trim());
/** O que ele disse durante a tarefa: responde à pergunta aberta ou corrige o caminho. */
export function recadoAoLume(texto: string): boolean {
  if (!tarefa || !texto.trim()) return false;
  if (mandouParar(texto)) { pararPor("ele disse para parar"); return true; }
  if (resposta && estado.pergunta) resposta(texto.trim());
  else {
    const mais = fila && acrescimo(texto, nomesLidos, fila.at(-1));
    if (mais) { fila!.push(...mais); mudar({ agora: `Anotei para depois: ${mais.join(", ")}` }); } else recados.push(texto.trim().slice(0, 500));
  }
  return true;
}
export function responderAoLume(sim: boolean): boolean {
  if (!resposta || !estado.confirma) return false;
  resposta(sim);
  return true;
}
const esperar = <T extends string | boolean | Mostrado>(): Promise<T | null> => new Promise((r) => { resposta = (v) => { resposta = null; mudar({ pergunta: "", opcoes: undefined, confirma: "", apontar: false }); r(v as T | null); }; });

/** Um toque na prévia, de 0 a 1 da tela principal: responde "onde fica?" ou vale para o próximo pedido. */
export function apontarNoLume(x: number, y: number): void {
  const b = screen.getPrimaryDisplay().bounds, p = screen.dipToScreenPoint({ x: Math.round(b.x + x * b.width), y: Math.round(b.y + y * b.height) });
  if (resposta && estado.apontar) { resposta({ ...p, nome: "", clicou: false }); return; }
  mostrado = { ...p, em: Date.now() };
  if (tarefa) void lugarMostrado(maos).then((t) => { if (t) recados.push(t); }); else mudar({ mostrou: true });
}
/** O lugar tocado há pouco, em palavras para o cérebro; usa uma vez só. */
async function lugarMostrado(m: Pick<MaosDoWindows, "pedir"> | null): Promise<string> {
  const p = mostrado; mostrado = null;
  if (!p || Date.now() - p.em > 3 * 60_000) return "";
  const nome = (await m?.pedir<{ nome?: string }>("ponto", { x: p.x, y: p.y }).catch(() => null))?.nome ?? "", d = screen.getPrimaryDisplay(), o = screen.screenToDipPoint(p);
  const mil = (v: number, total: number) => Math.round((v / total) * 1000);
  return `Ele apontou para este lugar da tela: ${nome ? `"${nome.slice(0, 80)}", ` : ""}a ${mil(o.x - d.bounds.x, d.bounds.width)} da largura e ${mil(o.y - d.bounds.y, d.bounds.height)} da altura da foto, em milésimos.`;
}
/** Não achou o botão: vê onde ele clica na tela de verdade, ou espera ele dizer. O mouse é dele enquanto isso. */
async function verOndeEleMostra(texto: string): Promise<Mostrado | string | null> {
  const g = new MaosDoWindows(), r = esperar<string | Mostrado>(), desiste = setTimeout(() => resposta?.(null), 5 * 60_000);
  mudar({ pergunta: texto, apontar: true });
  g.ligar();
  void (async () => {
    await g.pedir("gravar", { ignorar: process.pid, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados] });
    while (estado.apontar) {
      const { eventos: e } = await g.pedir<{ eventos: Evento[] }>("gravado", { max: 800 }), c = e.find((x) => x.que === "clique" && x.botao !== "direito" && x.x != null && x.y != null);
      if (c && estado.apontar) { resposta?.({ x: c.x!, y: c.y!, nome: c.nome ?? "", clicou: true }); return; }
    }
  })().catch((e: Error) => { if (estado.apontar) console.warn("[lume] não vi o clique:", e.message); });
  try { return await r; } finally { clearTimeout(desiste); g.fechar(); }
}

const ligarEsc = (): void => { try { globalShortcut.register("Escape", () => pararPor("Esc")); } catch { /* outro programa usa */ } };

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
  /** Pedido do celular: nada fala no PC, e as explicações vão marcadas para ele falar. */
  quieto?: boolean;
  /** "Não era isso": o que foi feito da outra vez e o que ele disse. Aqui a IA pensa, sem repetir o atalho. */
  outroJeito?: string;
  /** Está desfazendo: não vira outra tarefa no histórico. */
  desfazendo?: boolean;
  /** As mãos do celular: a tarefa é na tela de lá e nada aparece no PC. */
  celular?: MaosDoCelular;
  /** Música, lembrete, volume: a parte do pedido que não é na tela. */
  ely?: (pedido: string) => Promise<string>;
}

// ── Ensinar e repetir ─────────────────────────────────────────────────────────────────────
let gravador: MaosDoWindows | null = null, nomeDaAula = "", eventos: Evento[] = [];
export const ensinadas = (): Ensinada[] => limparEnsinadas(lerCofre("lumeTarefas"));
/** Os caminhos que deram certo em cada app (01/01): só nomes de botões. Uma memória só para o PC e o celular. */
const caminhos = (): Caminho[] => limparCaminhos(lerCofre("lumeCaminhos"));
export function caminhosDoLume(op?: { apagar?: unknown }): { app: string; pedido: string; passos: string[]; vezes: number }[] {
  if (op?.apagar !== undefined) gravarCofre("lumeCaminhos", op.apagar === "todos" ? [] : caminhos().filter((c) => `${c.app}|${c.pedido}` !== op.apagar));
  return caminhos().map(({ app, pedido, passos, vezes }) => ({ app, pedido, passos, vezes }));
}
/** As entregas lidas na escola, em Hoje e com lembrete. As que já estão lá não repetem. Devolve quantas entraram. */
function porEmHoje(l: { texto: string; quando: string }[]): number {
  const limpa = (t: string): string => semAcento(t).replace(/[^a-z0-9]+/g, " ").trim(), tem = new Set(listarPorFiltro("todas").map((t) => limpa(t.texto)));
  return l.filter((e) => !tem.has(limpa(e.texto)) && criarLembreteComTarefa(e.texto, e.quando, false, !e.quando.includes("T"), { usarPedido: false }).ok).length;
}
/** Três pedidos que combinam com o app da frente (ou com o que o celular diz estar aberto). Só pelo nome dele. */
export async function sugestoesDoLume(noCelular?: { processo: string; titulo: string }): Promise<{ app: string; pedidos: string[] }> {
  if (estado.trabalhando) return { app: "", pedidos: [] };
  let j = noCelular ?? null;
  if (!j) {
    if (process.platform !== "win32") return { app: "", pedidos: [] };
    const m = new MaosDoWindows(); m.ligar();
    try { j = (await m.pedir<{ janelas: JanelaAberta[] }>("janelas", { ignorar: process.pid })).janelas.find((x) => x.frente && !x.bloqueada) ?? null; } catch { /* sem sugestão */ } finally { m.fechar(); }
  }
  if (!j) return { app: "", pedidos: [] };
  const l = lugarDe(j); return { app: l.app, pedidos: sugestoes(l) };
}
/** "Como faz isso no app tal", lido da internet e resumido em poucas frases. Vai só o nome do app e a ação. */
async function comoSeFaz(lugar: Lugar, pedido: string): Promise<string | null> {
  const pergunta = perguntaParaPesquisar(lugar, pedido); if (!pergunta || ehParticular(lugar) && !lugar.app) return null;
  const { pesquisarEResponder } = await import("../services/pesquisa");
  const r = await Promise.race([pesquisarEResponder({ sistema: "Diga em até 3 frases curtas, em português, onde clicar para fazer isso no app: menu, botão e ordem. Sem introdução. Se o material não ensina, responda só: nada.", pergunta, maxTokens: 180 }), new Promise<null>((ok) => setTimeout(ok, 12_000, null))]);
  const t = r?.texto.replace(/\s+/g, " ").trim() ?? ""; return t.length > 12 && !/^nada\b/i.test(t) ? t.slice(0, 500) : null;
}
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

// ── Histórico: as últimas tarefas deste PC, e como voltar atrás ───────────────────────────
/** A foto do fim, com os bloqueados e os dados da ficha cobertos. "" quando não dá; null se a janela é bloqueada. */
async function fotoDoFim(m: MaosDoWindows): Promise<string | null> {
  await m.pedir("jogo", { ignorar: process.pid, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados] });
  const j = await m.pedir<Janela>("janela", { ignorar: process.pid }); if (j.bloqueada) return null;
  if (j.elementos.some((e) => e.senha)) return "";
  return (await m.pedir<{ jpg: string }>("foto", { largura: 720, cobrir: esconderDados(j.elementos, fichaParaUsar(limparFicha(lerCofre("meusDados")))) })).jpg;
}
export const historicoDoLume = (op?: { apagar?: unknown }): (Omit<Registro, "voltas"> & { volta: boolean })[] => {
  if (op?.apagar === true) gravarHistorico([]); else if (typeof op?.apagar === "string") gravarHistorico(lerHistorico().filter((r) => r.id !== op.apagar));
  return lerHistorico().map(({ voltas, ...r }) => ({ ...r, volta: podeDesfazer({ ...r, voltas }) }));
};
export async function desfazerDoHistorico(id: string): Promise<Fim> {
  const r = lerHistorico().find((x) => x.id === id);
  if (!r || !podeDesfazer(r)) return { fim: "erro", texto: "Essa tarefa não tem como desfazer." };
  if (tarefa || gravador) return { fim: "erro", texto: "Termine primeiro o que estou fazendo." };
  const meu = tarefa = new AbortController(), m = maos = new MaosDoWindows();
  mudar({ trabalhando: true, pedido: `Desfazer: ${r.pedido}`, agora: "Desfazendo", passos: [], pergunta: "", confirma: "", fim: null, celular: false, parte: undefined });
  recolherJanela(); abrirCamada(); ligarEsc();
  const soltar = (): void => { if (tarefa === meu) { tarefa = null; maos = null; } };
  let fim: Fim;
  try {
    m.ligar();
    await m.pedir("comecar", { cor: getConfig().lumeCor, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados], quieto: 0 });
    fim = await desfazerTarefa(r, { maos: m, ignorar: process.pid, lixeira: (c) => shell.trashItem(c), janelas: async (p) => { await m.pedir("terminar"); if (meu.signal.aborted) return { fim: "parado", texto: "Parei." }; soltar(); return pedirAoLume(p, { desfazendo: true }); } });
  } catch (e) { fim = meu.signal.aborted || (e as { parado?: string }).parado ? { fim: "parado", texto: "Parei antes de desfazer tudo." } : { fim: "erro", texto: `Não consegui desfazer: ${(e as Error).message}` }; }
  finally { await m.pedir("terminar").catch(() => {}); m.fechar(); globalShortcut.unregister("Escape"); soltar(); devolverJanela(); }
  if (fim.fim === "feito") gravarHistorico(lerHistorico().map((x) => (x.id === id ? { ...x, desfeito: true } : x)));
  mudar({ trabalhando: false, agora: "", fim });
  return fim;
}

// ── Só olhar: a leitura da foto, o vigiar e os botões da tela no celular (26/12) ──────────
/** Lê o texto da foto. Na tarefa do celular as mãos são dele, então quem lê é um programa das mãos só para isso. */
let leitor: MaosDoWindows | null = null, soltarLeitor: NodeJS.Timeout | null = null;
async function lerFoto(m: MaosDoWindows | null, jpg: string): Promise<Lido | null> {
  const quem = m ?? (leitor ??= new MaosDoWindows());
  if (!m) { clearTimeout(soltarLeitor ?? undefined); soltarLeitor = setTimeout(() => { leitor?.fechar(); leitor = null; }, 60_000); soltarLeitor.unref?.(); }
  return Promise.race([quem.pedir<Lido>("ler", { jpg }), new Promise<null>((ok) => setTimeout(ok, 2500, null))]).catch(() => null);
}
/** O que está à vista agora, sem tocar em nada; o que é bloqueado sai coberto. null: outra tarefa está na tela. */
async function espiar(m: MaosDoWindows, nome = ""): Promise<{ janela: Janela; lidos: Elemento[] } | null> {
  if (tarefa || gravador) return null;
  await m.pedir("jogo", { ignorar: process.pid, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados] });
  const janela = await m.pedir<Janela>("janela", { ignorar: process.pid }), ficha = fichaParaUsar(limparFicha(lerCofre("meusDados")));
  if (janela.bloqueada) return { janela: { ...janela, titulo: "", elementos: [], textos: [] }, lidos: [] };
  // Tocar em algo que o próprio programa diz onde está: não precisa ler a foto.
  if (nome && janela.elementos.some((e) => !e.coberto && nomeDoBotao(e.nome) === nome)) return { janela, lidos: [] };
  const cobrir = esconderDados(janela.elementos, ficha); for (const e of janela.elementos) if (e.senha) { e.valor = ""; cobrir.push([e.l, e.t, e.w, e.h]); }
  // A cápsula fica fora da foto: o que o próprio Lume escreveu não é a tela dele.
  protegerCamada(true); if (camadaVisivel()) await new Promise((ok) => setTimeout(ok, 60));
  const f = await m.pedir<Foto>("foto", { largura: 1920, ...(cobrir.length ? { cobrir } : {}) }).finally(() => { if (!tarefa) protegerCamada(false); }), l = await lerFoto(m, f.jpg);
  return { janela, lidos: l ? juntarPalavras(l, f, 1000) : [] };
}
const vigias = new Map<string, { condicao: string; em: number; fim: AbortController }>();
/** Com o PC dormindo não há tela para olhar. */
let acordado = -1;
const contarVigias = (): void => {
  if (vigias.size && acordado < 0) acordado = powerSaveBlocker.start("prevent-display-sleep");
  if (!vigias.size && acordado >= 0) { powerSaveBlocker.stop(acordado); acordado = -1; }
  mudar({ vigias: [...vigias].map(([id, v]) => ({ id, condicao: v.condicao, em: v.em })) });
};
/** Como o aviso chega nele: quem liga é o main (Windows e celular). */
let avisarDaVigia: (titulo: string, corpo: string) => void = () => {};
export const definirAvisoDaVigia = (fn: typeof avisarDaVigia): void => { avisarDaVigia = fn; };
export function pararDeVigiar(id?: string): boolean {
  const l = id ? [id] : [...vigias.keys()], tinha = l.some((k) => vigias.has(k));
  for (const k of l) { vigias.get(k)?.fim.abort(); vigias.delete(k); }
  if (tinha) contarVigias(); return tinha;
}
function cuidarDaVigia(pedido: string, o: OpcoesDoPedido): Fim | null {
  if (tarefa || process.platform !== "win32") return null;
  if (vigias.size && paraDeVigiar(pedido)) { pararDeVigiar(); return dizerNaHora(pedido, { fim: "feito", texto: "Certo, parei de vigiar." }); }
  const v = pedeVigia(pedido); if (!v) return null;
  if (o.celular) return { fim: "erro", texto: "Eu consigo vigiar a tela do PC, e a do celular ainda não. Peça na parte do PC." };
  if (vigias.size >= 3) return dizerNaHora(pedido, { fim: "erro", texto: "Já estou de olho em três coisas. Cancele uma primeiro." });
  comecarAVigiar(v, o);
  return dizerNaHora(pedido, { fim: "feito", texto: `De olho. ${v.depois ? `Quando acontecer, eu faço: ${v.depois}.` : "Aviso aqui e no celular."} Deixe à vista na tela.` });
}
const dizerNaHora = (pedido: string, fim: Fim): Fim => { lembrar(pedido, fim.texto); mudar({ trabalhando: false, pedido, agora: "", passos: [], pergunta: "", confirma: "", fim, celular: false, parte: undefined }); return fim; };
function comecarAVigiar(v: Vigia, o: OpcoesDoPedido): void {
  const id = `v${Date.now().toString(36)}`, fim = new AbortController(), m = new MaosDoWindows();
  vigias.set(id, { condicao: v.condicao, em: Date.now(), fim }); m.ligar();
  void vigiar({ vigia: v, sinal: fim.signal,
    olhar: async () => { const e = await espiar(m); return e && [e.janela.titulo, ...e.janela.elementos.map((x) => [x.nome, x.valor, x.estado].filter(Boolean).join(" ")), ...(e.janela.textos ?? []), ...e.lidos.map((x) => x.nome)].filter(Boolean).join("\n"); },
    // Com jogo aberto, só a nuvem: a IA do PC usa a placa de vídeo, e o jogo travaria.
    perguntar: async (antes, agora) => ver(`${PERGUNTA_DA_VIGIA}\n\n${perguntaDaVigia(v.condicao, antes, agora)}`, { type: "object", properties: { aconteceu: { type: "boolean" }, prova: { type: "string" } }, required: ["aconteceu", "prova"] }, "", AbortSignal.any([fim.signal, AbortSignal.timeout(60_000)]), false, await emJogo() ? { local: null } : {}),
    dormir: (ms) => new Promise((ok) => { const t = setTimeout(ok, ms); fim.signal.addEventListener("abort", () => { clearTimeout(t); ok(); }, { once: true }); }),
  }).catch(() => ({ fim: "cansou" as const, prova: "" })).then(async (r) => {
    m.fechar(); if (!vigias.delete(id)) return;
    contarVigias(); console.log(`[lume] vigia: ${r.fim}`);
    if (r.fim === "parou") return;
    if (r.fim === "cansou") { avisarDaVigia("Parei de vigiar", `Olhei por muito tempo e não vi: ${v.condicao}.`); return; }
    avisarDaVigia("Aconteceu", `${v.condicao[0].toUpperCase()}${v.condicao.slice(1)}${r.prova ? `. Na tela: "${r.prova.slice(0, 80)}"` : ""}`);
    if (!v.depois) return;
    for (let i = 0; tarefa && i < 60; i++) await new Promise((ok) => setTimeout(ok, 1000));
    if (!tarefa) await pedirAoLume(v.depois.replace(/\b(?:nele|nela|nisso)\b/i, () => `em "${r.prova || v.condicao}"`), o);
  }).catch((e) => console.warn("[lume] vigia:", (e as Error).message));
  contarVigias();
}

export interface BotaoDaTela { nome: string; tipo: "botao" | "campo" | "texto"; x: number; y: number }
export interface TelaDoPc { titulo: string; botoes: BotaoDaTela[]; texto: string; ocupado?: boolean; bloqueada?: boolean; administrador?: boolean }
const CLICAVEL = /^(?:Button|MenuItem|TabItem|ListItem|Hyperlink|CheckBox|RadioButton|ComboBox|TreeItem|SplitButton)$/;
const nomeDoBotao = (t: string): string => semAcento(t.split(" | ")[0].trim().slice(0, 60)).toLowerCase();
/** As mãos do toque pelo celular ficam prontas por um minuto: abrir um programa novo a cada toque atrasava. */
let doToque: MaosDoWindows | null = null, soltarToque: NodeJS.Timeout | null = null;
function maosDoToque(): MaosDoWindows {
  clearTimeout(soltarToque ?? undefined); soltarToque = setTimeout(() => { doToque?.fechar(); doToque = null; }, 60_000); soltarToque.unref?.();
  return (doToque ??= new MaosDoWindows());
}
/** Os botões e o texto da tela, para o celular tocar pelo nome (e copiar). Não usa IA. */
export async function telaDoPc(): Promise<TelaDoPc> {
    const m = maosDoToque(), e = await espiar(m); if (!e) return { titulo: "", botoes: [], texto: "", ocupado: true };
    // Só a janela da frente: o texto das que estão atrás confundiria a lista.
    const c = await m.pedir<{ l: number; t: number; w: number; h: number }>("caixa", { ignorar: process.pid }).catch(() => null);
    if (c && c.w > 0) e.lidos = e.lidos.filter((x) => x.x >= c.l && x.x <= c.l + c.w && x.y >= c.t && x.y <= c.t + c.h);
    const vistos = new Set<string>(), botoes: BotaoDaTela[] = [], por = (l: Elemento[], tipo: BotaoDaTela["tipo"]): void => { for (const x of l) { const nome = x.nome.split(" | ")[0].trim().slice(0, 60), k = semAcento(nome).toLowerCase(); if (nome.length < 2 || vistos.has(k) || x.coberto || x.senha) continue; vistos.add(k); botoes.push({ nome, tipo, x: x.x, y: x.y }); } };
    por(e.janela.elementos.filter((x) => CLICAVEL.test(x.tipo)), "botao"); por(e.janela.elementos.filter((x) => x.tipo === "Edit"), "campo"); por(e.lidos.filter((x) => x.nome.length <= 40), "texto");
    return { titulo: e.janela.titulo.slice(0, 120), botoes: botoes.slice(0, 120), texto: e.lidos.map((x) => x.nome).join("\n").slice(0, 6000), ...(e.janela.bloqueada ? { bloqueada: true } : {}), ...(e.janela.administrador ? { administrador: true } : {}) };
}
/** Toca num botão da lista. Olha de novo antes: se ele saiu do lugar, vai no lugar novo; se sumiu, não clica. */
export async function tocarNaTela(nome: string, x: number, y: number): Promise<Fim> {
  if (tarefa || gravador) return { fim: "erro", texto: "Estou no meio de outra tarefa." };
  const m = maosDoToque(), k = nomeDoBotao(nome);
  try {
    const e = await espiar(m, k); if (!e) return { fim: "erro", texto: "Estou no meio de outra tarefa." };
    if (e.janela.bloqueada) return { fim: "erro", texto: "Esse programa está na sua lista de bloqueados." };
    if (e.janela.administrador) return { fim: "erro", texto: JANELA_DE_ADMINISTRADOR };
    const iguais = [...e.janela.elementos, ...e.lidos].filter((q) => !q.coberto && nomeDoBotao(q.nome) === k).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    if (!iguais.length) return { fim: "erro", texto: `"${nome}" não está mais na tela. Atualize a lista.` };
    // A cápsula aberta por cima do botão levaria o clique.
    if (camadaVisivel()) { const p = screen.screenToDipPoint({ x: iguais[0].x, y: iguais[0].y }), a = areaDaCamada() ?? { x: 0, y: 0 }; enviarAoLume("lume:liberar", { x: p.x - a.x, y: p.y - a.y }); await new Promise((ok) => setTimeout(ok, 320)); }
    await m.pedir("comecar", { cor: getConfig().lumeCor, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados], quieto: 1 });
    await m.pedir("clicar", { x: iguais[0].x, y: iguais[0].y, ms: 180 }); await m.pedir("assentar", { max: 500 }); await m.pedir("terminar");
    return { fim: "feito", texto: `Cliquei em "${nome}".` };
  } catch (e) { return { fim: "erro", texto: (e as { parado?: string }).parado ? "Você mexeu no mouse, então parei." : `Não consegui: ${(e as Error).message}` }; }
}

const lembrar = (pedido: string, texto: string): void => { conversa.push({ de: "Usuário", texto: pedido }, { de: "Lume", texto }); conversa.splice(0, Math.max(0, conversa.length - 12)); };

/** Existe no Windows e dentro de quase todo programa: depois de abrir um, "abre as configurações" é a dele. */
const NOME_COMUM = /\b(configuracoes|ajustes|fotos|email|calendario|relogio|camera|contatos|mensagens|ajuda|terminal|loja)$/;
const NAVEGADOR = /^(google chrome|brave|microsoft edge|mozilla firefox|firefox|opera)$/i;
const NAO_E_SITE = /\b(pasta|arquivo|programa|aplicativo|app|botao|aba|menu|janela|configurac\w*|ajustes?|documento|planilha|foto|video)\b/;
/** Abre o site no navegador dele e espera a página aparecer na frente. */
async function abrirSite(m: Pick<MaosDoWindows, "pedir">, nome: string): Promise<Atalho | null> {
  const url = await acharSite(nome); return url ? irPara(m, url) : null;
}
async function irPara(m: Pick<MaosDoWindows, "pedir">, url: string, fim = ""): Promise<Atalho> {
  const casa = new URL(url).hostname.replace(/^www\./, "");
  await shell.openExternal(url);
  let volta = 0;
  for (const fim = Date.now() + 12_000; Date.now() < fim;) {
    await new Promise((ok) => setTimeout(ok, 300));
    // O navegador pode ter aberto a aba atrás de outra janela, ou estar abrindo agora: traz ele para a frente.
    if (++volta % 4 === 0) {
      const { janelas = [] } = await m.pedir<{ janelas?: { h: number; processo: string; frente?: boolean; bloqueada?: boolean }[] }>("janelas", { ignorar: process.pid }).catch(() => ({ janelas: [] })), nav = janelas.find((j) => NAVEGADORES.test(j.processo.toLowerCase()) && !j.bloqueada);
      if (nav && !nav.frente) await m.pedir("trazer", { h: nav.h }).catch(() => {});
    }
    await m.pedir("ativar", { ignorar: process.pid }).catch(() => {});
    if ((await m.pedir<{ url: string }>("endereco").catch(() => ({ url: "" }))).url?.includes(casa.split(".").slice(-2).join("."))) break;
  }
  await m.pedir("assentar", { max: 1500 }).catch(() => {});
  return { passos: [], fim: fim || `Abri ${casa}.`, feito: fim || `Abri o site ${casa}` };
}

/** O jogo está aberto: joga. Não está, ou falta começar: o Lume abre, começa e tenta de novo. */
/** A que ficou pela metade: é ela que ele quer de volta, e não outra. */
let ultimaPartida: { jogo: NomeDoJogo; em: number } | null = null;
const guardarPartida = (jogo: NomeDoJogo, r: Fim): void => { ultimaPartida = r.fim === "feito" ? null : { jogo, em: Date.now() }; };
async function jogarNaTela(q: NonNullable<ReturnType<typeof jogoDoPedido>>, d: OpcoesDaTarefa, narrar?: OpcoesDoJogo["narrar"]): Promise<Fim> {
  const o = { ...d, ver, abrirFoto, folha, pedaco, motor, narrar }, solo = querSolo(d.pedido) || /\b(inici|comec|nova partida|outra partida)/.test(semAcento(d.pedido));
  let r = await jogar(q, o);
  // Uma partida contra gente está aberta, mas ele quer uma sozinho: sai dela pelo começo de outra.
  if (r && !(r.texto === VALE_PONTOS && solo)) { guardarPartida(q.jogo, r); return r; }
  const titulo = (await d.maos.pedir<{ titulo?: string }>("janela", { ignorar: process.pid, max: 1 }).catch(() => null))?.titulo ?? "";
  if (naoAbraOutra(q.jogo, titulo, solo, ultimaPartida)) return { fim: "erro", texto: `Não consegui ler o tabuleiro que está aberto, e não comecei outra partida para não estragar a sua. Deixe ele inteiro à vista, sem nada em cima, e peça de novo. Para uma nova, diga "comece uma partida nova".` };
  const nome = q.jogo === "geoguessr" ? "GeoGuessr; se pedir conta, use openguessr.com, que é igual e abre sem conta, em World" : NOME_DO_JOGO[q.jogo];
  const pronto = q.jogo === "geoguessr" ? "a foto da rua ocupar a tela, com o mapa pequeno no canto" : q.jogo === "poker" ? "eu estiver sentado na mesa, com as cartas ou os botões aparecendo" : "o tabuleiro aparecer inteiro";
  for (let k = 0; k < 2; k++) {
    const a = await rodar({ ...d, pedido: `Pedido dele: "${d.pedido}". Por enquanto só deixe o jogo pronto (${nome}) no navegador ou no programa: abra, se não está aberto, e comece uma partida nova, contra o computador ou sozinho. ${COMO_SOLO[q.jogo] ?? ""} Se o jogo já está aberto, continue de onde está, sem abrir outro. A partida só começou quando ${pronto}: enquanto houver botão de começar, como Continuar, Jogar, Play ou Start, clique nele, e feche o aviso, a ajuda ou a propaganda que tampa. Aviso de cookies: escolha recusar ou só o essencial. Conclua só quando ${pronto}. Não faça nenhuma jogada, não crie conta e não aposte dinheiro.` });
    if (a.fim !== "feito") return a;
    r = await jogar(q, o); if (r) { guardarPartida(q.jogo, r); return r; }
  }
  return { fim: "erro", texto: q.jogo === "geoguessr" ? "Não achei a foto da rua na tela. Comece a partida, deixe a rua aparecendo e peça de novo." : `Não achei o ${nome} na tela. Deixe o jogo aberto na frente, com ele inteiro aparecendo, e peça de novo.` };
}

/** "Fecha ele", sem saber quem é: pergunta, com os nomes. Nunca vai para o cérebro, que mexeria na janela errada. */
async function perguntarQual(pedido: string, s: Exclude<Seguida, { pedido: string }>, o: OpcoesDoPedido): Promise<Fim> {
  const acabar = (r: Fim): Fim => { mudar({ trabalhando: false, pedido, agora: "", passos: [], pergunta: "", confirma: "", fim: r, celular: !!o.celular, parte: undefined }); return r; };
  if ("falta" in s) return acabar({ fim: "erro", texto: s.falta });
  const meu = tarefa = new AbortController(), vigia = setInterval(() => { if ((o.vale && !o.vale()) || o.celular?.sumiu) pararPor(o.celular?.sumiu ? "celular sumiu" : "outro pedido"); }, 120);
  recados = [];
  mudar({ trabalhando: true, pedido, agora: "", passos: [], pergunta: "", confirma: "", fim: null, celular: !!o.celular, mostrou: false, apontar: false, parte: undefined });
  let dito: string | null = null;
  try {
    const opcoes = s.opcoes.length || o.celular ? s.opcoes : await janelasAbertas();
    if (meu.signal.aborted) return acabar({ fim: "parado", texto: "Parei." });
    if (!opcoes.length) return acabar({ fim: "erro", texto: `Não sei de qual você está falando. Diga o nome, por exemplo "${s.verbo} o YouTube".` });
    // O celular ainda não mostra os botões: os nomes vão no texto.
    mudar({ pergunta: o.celular ? `${s.duvida} ${opcoes.join(", ")}?` : s.duvida, opcoes }); o.aoPerguntar?.(`${s.duvida} ${opcoes.join(", ")}?`);
    dito = await esperar<string>();
  } finally { clearInterval(vigia); if (tarefa === meu) tarefa = null; }
  const nome = (dito ?? "").trim().replace(/[.!?]+$/, "").replace(/^(?:o|a|os|as) /i, "");
  return !nome || meu.signal.aborted || mandouParar(nome) ? acabar({ fim: "parado", texto: `Certo, não mexi em nada. Se quiser, diga já com o nome: "${s.verbo} o YouTube".` }) : pedirAoLume(`${s.verbo} o ${nome}`, o);
}
/** Os programas que ele tem abertos, do mais recente ao mais antigo. */
async function janelasAbertas(): Promise<string[]> {
  const m = new MaosDoWindows(); m.ligar();
  try { return [...new Set((await m.pedir<{ janelas: JanelaAberta[] }>("janelas", { ignorar: process.pid })).janelas.filter((j) => !j.bloqueada).map((j) => (j.titulo.split(/\s[-–—|]\s/).pop() ?? "").trim()).filter(Boolean))].slice(0, 5); } catch { return []; } finally { m.fechar(); }
}

/** Faz o pedido na tela. Se já há uma tarefa, o texto vira um recado para ela. */
export const pedirAoLume = (pedido: string, o: OpcoesDoPedido = {}): Promise<Fim> => saidas.com(() => pedir(pedido, o));
async function pedir(pedido: string, o: OpcoesDoPedido): Promise<Fim> {
  const daVigia = cuidarDaVigia(pedido, o); if (daVigia) return daVigia;
  if (recadoAoLume(pedido)) return { fim: "feito", texto: "Certo, anotei e continuo." };
  const errei = fresco(!!o.celular) && !gravador && !o.outroJeito ? naoEraIsso(pedido) : null; if (errei !== null) return tentarOutro(errei, o);
  const volta = dizContinua(pedido), retomada = volta && !volta[1] ? ultimo! : null, feitos = retomada?.passos ?? undefined;
  if (process.platform !== "win32") return { fim: "erro", texto: "O Lume só funciona no Windows." };
  if (gravador) return { fim: "erro", texto: "Estou vendo você me ensinar. Aperte Parar para guardar e me peça de novo." };
  const inteiro = volta ? { pedido: ultimo!.pedido } : completo(pedido, !!o.celular);
  // "Desfaz", e não foi janela: se o último pedido mexeu em arquivo, o histórico sabe voltar.
  const ultimaTarefa = "falta" in inteiro && !o.celular && lerHistorico()[0]; if (ultimaTarefa && Date.now() - ultimaTarefa.em < 300_000 && podeDesfazer(ultimaTarefa)) return desfazerDoHistorico(ultimaTarefa.id);
  if (!("pedido" in inteiro)) return perguntarQual(pedido, inteiro, o);
  pedido = inteiro.pedido;
  if (!o.celular && pedeSom(pedido)) return dizerNaHora(pedido, { fim: "feito", texto: "Isso eu arrumo pelo celular. Diga a mesma coisa à Ely ou ao Lume dele." });
  if (!o.celular && pedeCuidado(pedido)) return dizerNaHora(pedido, { fim: "feito", texto: "Isso eu arrumo pelo celular. Diga a mesma coisa ao Lume dele, ou abra Ajustes, Shizuku, e toque em Cuidar agora." });
  const cel = o.celular ?? null, aula = pediuParaEnsinar(pedido), ensinada = aula || cel ? null : acharEnsinada(pedido, ensinadas()), mostrar = !ensinada && pediuSoMostrar(pedido);
  let apontou = "";
  if (cel && (aula || mostrar)) return { fim: "erro", texto: "Ensinar e só mostrar funcionam na tela do PC por enquanto. No celular eu faço o pedido direto." };
  if (aula) return comecarAEnsinar(aula.nome);
  const cfg = getConfig(), meu = tarefa = new AbortController(), t0 = Date.now();
  recados = [];
  mudar({ trabalhando: true, pedido, agora: "Olhando a tela", passos: [], pergunta: "", confirma: "", fim: null, celular: !!cel, mostrou: false, apontar: false, parte: undefined });
  if (!cel) {
    recolherJanela();
    abrirCamada();
    protegerCamada(true); // a camada não entra na foto que vai para o cérebro
    ligarEsc();
  }
  if (!ensinada && !ehObvio(pedido)) aquecerCerebro(!!cel);
  const m = maos = cel ?? prontas ?? new MaosDoWindows(); prontas = cel ? prontas : null;
  if (m instanceof MaosDoWindows) m.ligar();
  void programasDoIniciar();
  const div = retomada?.partes ?? (ensinada || mostrar ? { partes: [pedido], restricao: "" } : dividir(pedido, nomesLidos));
  const contou = "contou" in div ? div.contou : undefined;
  const minhaFila = fila = "fila" in div ? div.fila : [...div.partes], feitas: Feita[] = [...(retomada?.partes?.feitas ?? [])], jaFeitas = feitas.length, quantas = minhaFila.length;
  // Jogo em tela cheia na frente: o pedido sobre ele é feito nos menus; o resto só com o ok dele.
  const cheia = cel || ensinada ? null : await m.pedir<JanelaCheia>("jogo", { ignorar: process.pid }).catch(() => null), jogoAberto = ehJogoAberto(cheia) ? cheia : null;
  const sairDoJogo = !!jogoAberto && !jogoDoPedido(pedido) && pedeOutraCoisa(pedido, jogoAberto, nomesLidos); let noJogo = jogoAberto && !sairDoJogo && !jogoDoPedido(pedido) ? jogoAberto : null;
  if (noJogo && !retomada?.partes) { const suas = minhaFila.splice(0, quantas), l = partesNoJogo(pedido, suas, (x) => pedeOutraCoisa(x, jogoAberto!, nomesLidos) || ehDaEly(x)); if (l.length < 2) div.restricao = ""; minhaFila.unshift(...l); } // junto; o que ele emendou nesse meio-tempo fica
  const varias = minhaFila.length > 1 || !!contou, voltas: Volta[] = []; let desde = 0, fez: { arquivo?: Atalho["mexido"]; campo?: { campo: string; antes: string } | null } = {}, comLogin = false;
  const lerArea = async (alvo: string, unico: (els: Elemento[], alvo: string) => Elemento | null) => {
    const { elementos } = await m.pedir<{ elementos: Elemento[] }>("area");
    return { elementos, coberto: !!unico(elementos, alvo)?.coberto };
  };
  const vigia = setInterval(() => { if ((o.vale && !o.vale()) || cel?.sumiu) pararPor(cel?.sumiu ? "celular sumiu" : "outro pedido"); }, 120);
  let jogo = ensinada || noJogo || varias || gestoDeJanela(pedido) ? null : jogoDoPedido(pedido);
  // "Me ajuda nessa partida": o jogo é o que está na tela.
  if (!jogo && !ensinada && !noJogo && !varias && !cel && !gestoDeJanela(pedido) && falaDeJogo(pedido)) {
    await m.pedir("ativar", { ignorar: process.pid }).catch(() => {});
    const [j, e] = await Promise.all([m.pedir<Janela>("janela", { ignorar: process.pid }), m.pedir<{ url: string }>("endereco")].map((p) => p.catch(() => null))) as [Janela | null, { url: string } | null];
    if (j && !j.bloqueada) jogo = jogoDaTela(pedido, j.titulo, e?.url ?? "");
    // "Joga aí", com outra coisa na frente: é o jogo de que falavam.
    jogo ??= jogoDaConversa(pedido, conversa);
  }
  /** Programa instalado: abre pelo Windows e confere a janela dele. */
  const programa = async (nome: string, comPressa = false): Promise<Atalho | null> => {
    if (!ehNavegador(nome)) return abrirPrograma({ comPressa, nome, programas: await appsInstalados().catch(() => []), maos: m, pid: process.pid, sinal: meu.signal, lancar: abrirInstalado, esperar: (ms) => new Promise((ok) => setTimeout(ok, ms)) });
    const aberto = (await m.pedir<{ janelas: JanelaAberta[] }>("janelas", { ignorar: process.pid })).janelas.find((j) => /^(chrome|msedge|firefox|brave|opera|vivaldi)$/i.test(j.processo) && !j.bloqueada);
    if (!aberto) return irPara(m, "https://www.google.com", "Abri o navegador.");
    await m.pedir("trazer", { h: aberto.h });
    return { passos: [], fim: "Abri o navegador.", feito: "trouxe o navegador, que já estava aberto, para a frente" };
  };
  const dormir = (ms: number) => new Promise<void>((ok) => { const t = setTimeout(ok, ms); meu.signal.addEventListener("abort", () => { clearTimeout(t); ok(); }, { once: true }); });
  /** Fechar, minimizar, lado a lado, aba nova, uma página de Configurações, uma pasta: na hora, sem olhar a tela. */
  const direto = async (parte: string, antes = ""): Promise<Atalho | null> => {
    const arquivo = pedidoDeArquivo(parte); if (arquivo) { const a = await fazerArquivo(arquivo, (chave) => app.getPath(chave as "downloads")); fez.arquivo = a.mexido; return a; }
    const lugar = lugarDireto(parte, antes, siteConhecido);
    if (lugar?.url.startsWith("https:")) return irPara(m, lugar.url, `Abri: ${lugar.nome}.`);
    // Steam e Epic: o endereço delas só existe com o programa instalado.
    if (lugar && acharNome(/^steam/.test(lugar.url) ? "Steam" : "Epic Games Launcher", nomesLidos.length ? nomesLidos : await programasDoIniciar())) { await shell.openExternal(lugar.url); await dormir(900); await m.pedir("assentar", { max: 1500 }); return { passos: [], fim: `Abri: ${lugar.nome}.`, feito: `abri: ${lugar.nome}` }; }
    const g = gestoDeJanela(parte);
    if (g) {
      const apps = await appsInstalados().catch(() => []);
      return fazerGesto(g, { telas: screen.getAllDisplays().length, maos: m, pid: process.pid, abrir: programa, nome: (x) => acharPrograma(x, apps), esperar: dormir, confirmar: async (motivo) => { mudar({ confirma: motivo }); o.aoPerguntar?.(motivo); return (await esperar<boolean>()) === true; } });
    }
    const q = entender(parte), alvo = q?.abrir && !q.area ? q.alvo : "", ajuste = paginaDeAjustes(alvo), pasta = pastaComum(/\bpasta\b/i.test(parte) ? `pasta ${alvo}` : alvo);
    const dele = !ajuste && !pasta && q?.abrir && /\bpasta\b/i.test(parte) ? acharPasta(alvo, (chave) => app.getPath(chave as "downloads")) : null;
    if (!ajuste && !pasta && !dele) return null;
    if (ajuste) await shell.openExternal(ajuste.uri); else if (await shell.openPath(dele ?? app.getPath(pasta!.chave as "downloads"))) return null;
    await dormir(700); await m.pedir("assentar", { max: 1500 });
    const fim = ajuste ? `Abri as configurações de ${ajuste.nome}.` : `Abri a pasta ${pasta?.nome ?? alvo}.`;
    return { passos: [], fim, feito: fim.toLowerCase() };
  };
  /** "Quanto é 15% de 240", sem falar na Calculadora: responde, sem abrir nada. */
  const respostaDaConta = (parte: string): Atalho | null => {
    const c = !cel && /calculadora/i.test(minhaFila.join(" ")) ? null : contaDe(parte);
    return c && { passos: [], fim: `${c.mostra} = ${c.valor}.`, feito: `${c.mostra} = ${c.valor}` };
  };
  const abrirNoSite = async (url: string): Promise<boolean> => { if (!(await m.pedir<{ aberto?: string }>("abrir", { nome: "", url })).aberto) return false; await m.pedir("assentar", { max: 2500 }); return true; };
  const siteNoCelular = async (parte: string): Promise<Atalho | null> => {
    const lugar = lugarDireto(semDizerCelular(parte), feitas.length ? minhaFila[feitas.length - 1] : "", siteConhecido, true), url = lugar?.url ?? siteNoPedido(parte); if (!url || !(await abrirNoSite(url))) return null;
    if (lugar) return { passos: [], fim: `Abri: ${lugar.nome}.`, feito: `abri: ${lugar.nome}` };
    const nome = url.replace(/^https:\/\//, ""); return { passos: [], fim: `Abri o site ${nome}.`, feito: `abri o site ${nome}` };
  };
  let noAparelho: string[] = []; // os apps do celular, quando ele não achou o que foi dito
  const conta = { respostas: 0, invalidas: 0, pontos: 0 }; let relato: { passos: string[]; parou: string } = { passos: [], parou: "" };
  let seguindo: Caminho | null = null, lugarDoFim: Lugar | null = null;
  let recusou = false, primeiro = 0, r: Fim, narrou = false, livreEm = 0, fotoNoFim: Promise<string | null> = Promise.resolve("");
  /** A explicação do jogo: aqui, na voz da Ely; pedida pelo celular, é ele que fala. */
  const narrar = async (texto: string, esperar: boolean): Promise<void> => {
    if (!cfg.lumeFalaNoJogo) return;
    const falando = () => (o.quieto ? Date.now() < livreEm : estaFalando());
    if (falando() && !esperar) return;
    for (const fim = Date.now() + 12_000; falando() && Date.now() < fim && !meu.signal.aborted;) await new Promise((ok) => setTimeout(ok, 80));
    if (meu.signal.aborted) return;
    if (o.quieto) { livreEm = Date.now() + 700 + texto.length * 62; mudar({ passos: estado.passos.map((p, i, l) => (i === l.length - 1 ? { ...p, voz: true as const } : p)) }); return; }
    narrou = true; void falar(texto).catch(() => {});
  };
  try {
    const d: OpcoesDaTarefa = {
      pedido, conversa: conversa.slice(-6), maos: m, sinal: meu.signal, pid: process.pid, cor: cfg.lumeCor, ms: msDoCursor(cfg.lumeVelocidade),
      bloqueados: [...SEMPRE_BLOQUEADOS, ...cfg.lumeBloqueados], ficha: fichaParaUsar(limparFicha(lerCofre("meusDados"))), senha: (onde) => senhaPara(limparSenhas(lerCofre("lumeSenhas")), onde),
      celular: !!cel, perigo: cel ? perigoNoCelular : noJogo ? (p, nome) => (p.acao.startsWith("clicar") ? gastaNoJogo([p.alvo, nome].filter(Boolean).join(" | ")) : "") : undefined,
      cena: !!noJogo, contexto: noJogo ? dicaNoJogo(noJogo) : undefined,
      atalho: async (janela, inteiro) => { if (noJogo || o.outroJeito) return null; const pedido = inteiro.replace(/, mas (?:n[aã]o|sem) .*$/i, ""); if (cel) { const s = gestoNoCelular(pedido), feito = s && await fazerNoCelular(cel, s, dormir); if (feito) return feito; const antes = minhaFila[feitas.length - 1] ?? "", q = soAbrir(pedido), b = pesquisaDireta(pedido, antes); return q ? abrirNoCelular(cel, q) : respostaDaConta(pedido) ?? (b && (antes || b.disse || !temBusca(janela)) ? pesquisarNoCelular(cel, b) : null); } const g = await direto(pedido, minhaFila[feitas.length - 1]); if (g) return g; const c = contaNaCalculadora(pedido, janela) ?? respostaDaConta(pedido); if (c) return c; if (feitas.length && NOME_COMUM.test(semAcento(pedido))) return null; const b = pesquisaDireta(pedido); if (b && (b.disse || !temBusca(janela))) return irPara(m, b.url, `Pesquisei "${b.busca}".`); const q = entender(pedido); if (q?.ir) return (/^entr/.test(semAcento(pedido)) ? await atalho(pedido, janela, lerArea, []) ?? await programa(q.alvo) : await programa(q.alvo) ?? await atalho(pedido, janela, lerArea, [])) ?? (ehSite(pedido, q.alvo) ? abrirSite(m, q.alvo) : null); return await atalho(pedido, janela, lerArea, []) ?? (q?.abrir && !q.area ? await programa(q.alvo) ?? (NAO_E_SITE.test(semAcento(pedido)) ? null : abrirSite(m, q.alvo)) : null); },
      abrir: async (nome) => (noJogo ? null : cel ? abrirNoCelular(cel, nome, (l) => { noAparelho = l; }) : await abrir(nome, lerArea, []) ?? (gestoDeJanela(`abre ${nome}`)?.op === "navegador" || lugarDireto(`abre ${nome}`, "", siteConhecido) ? await direto(`abre ${nome}`) : null) ?? await programa(nome) ?? abrirSite(m, nome)),
      programas: noJogo ? async () => [] : cel ? async () => noAparelho : async () => (await programasDoIniciar()).filter((n) => n.length < 30),
      lerFoto: (jpg) => lerFoto(cel ? null : m as MaosDoWindows, jpg),
      icones: async () => cel || noJogo ? [] : (await m.pedir<{ elementos: Elemento[] }>("area")).elementos.map((e) => e.nome),
      ocupado: async () => { const q = await quemOcupaGpu(); return q ? `${q} está usando a placa de vídeo.` : ""; },
      pensar: (dados, sinal, ler) => pensar(dados, sinal, (t) => { conta.respostas++; try { return ler(t); } catch (e) { conta.invalidas++; throw e; } }),
      localizar: (...a) => { conta.pontos++; return localizar(...a); },
      relato: (x) => { relato = x; },
      aoLugar: (l) => { lugarDoFim = l; },
      caminho: (lugar, pedido) => { if (!cfg.lumeAprende) return ""; const c = acharCaminho(caminhos(), lugar.app, pedido); if (c) seguindo = c; return c ? dicaDoCaminho(c) : ""; },
      caminhoPronto: (lugar, pedido, processo) => { const menu = cel && !o.outroJeito ? menuNoCelular(semDizerCelular(pedido), processo) : null; if (menu) return menu; const c = cfg.lumeAprende && !o.outroJeito ? acharCaminho(caminhos(), lugar.app, pedido) : null, l = c && caminhoDireto(c, pedido); if (l) seguindo = c; return l; },
      // Seguiu o que sabia e não deu: o app mudou, então esquece.
      aprender: (pedido, pegadas, fim) => {
        if (!cfg.lumeAprende) return;
        const novo = fim === "feito" ? caminhoDe(pedido, pegadas, Date.now()) : null, velho = seguindo; seguindo = null;
        if (novo) gravarCofre("lumeCaminhos", juntarCaminho(caminhos(), novo)); else if (velho && fim === "erro") gravarCofre("lumeCaminhos", caminhos().filter((c) => c.app !== velho.app || c.pedido !== velho.pedido));
      },
      pesquisar: cfg.lumePesquisa ? comoSeFaz : undefined,
      // Mais de um campo, ou um que não dá para ler: melhor não prometer que desfaz.
      escreveu: (q) => { fez.campo = fez.campo === undefined ? q : fez.campo && q?.campo === fez.campo.campo ? fez.campo : null; },
      recados: () => recados.splice(0), mostrar, ensinada, feitos,
      avisar: (evento, d) => {
        if (soltas.has(meu)) return;
        if (evento === "estado") mudar({ agora: String(d ?? "").slice(0, 160) || estado.agora });
        else if (evento === "passo") {
          if (!primeiro) primeiro = Date.now() - t0;
          const texto = String((d as { texto?: string })?.texto ?? "").slice(0, 160);
          if (mostrar) o.aoPerguntar?.(texto);
          mudar({ agora: texto, passos: [...estado.passos, { texto, em: Date.now() }].slice(-60) });
        }
      },
      confirmar: (motivo) => { mudar({ confirma: motivo }); o.aoPerguntar?.(motivo); return esperar<boolean>(); },
      mostreOnde: cel ? undefined : (texto) => { o.aoPerguntar?.(texto); return verOndeEleMostra(texto); },
      perguntar: (texto) => { mudar({ pergunta: texto, opcoes: opcoesDaPergunta(texto) }); o.aoPerguntar?.(texto); return esperar<string>(); },
      liberarPonto: async (x, y) => { if (cel) return; const p = screen.screenToDipPoint({ x, y }), a = areaDaCamada() ?? { x: 0, y: 0 }; enviarAoLume("lume:liberar", { x: p.x - a.x, y: p.y - a.y }); },
      liberarArea: (q) => { if (cel) return; const r = screen.screenToDipRect(null, { x: q.l, y: q.t, width: q.w, height: q.h }), a = areaDaCamada() ?? { x: 0, y: 0 }; enviarAoLume("lume:afastar", { l: r.x - a.x, t: r.y - a.y, w: r.width, h: r.height }); },
      desenhar: cel ? () => {} : desenhar,
      semEsc: async (tecla, fn) => {
        const e = !cel && tecla.split("+").includes("esc");
        if (e) globalShortcut.unregister("Escape");
        try { return await fn(); } finally { if (e && tarefa === meu) ligarEsc(); }
      },
    };
    if (sairDoJogo && jogoAberto) {
      const nome = jogoAberto.titulo.trim() || jogoAberto.processo;
      minhaFila.forEach((p, i) => { minhaFila[i] = p.replace(/\b(?:o|esse|este) jogo\b/i, nome); });
      recusou = !mandouTirar(pedido, jogoAberto) && !(await d.confirmar(`Tirar ${jogoAberto.titulo.trim() || "o jogo"} da frente para fazer isso`));
    }
    if (mostrado && !cel) apontou = await lugarMostrado(m);
    /** O texto que ficou no campo em que ele escreveu nesta parte. */
    const escritoAgora = async (): Promise<Escrito | null> => {
      const c = fez.campo; if (!c || meu.signal.aborted) return null;
      const [j, { janelas }] = await Promise.all([m.pedir<Janela>("janela", { ignorar: process.pid }), m.pedir<{ janelas: JanelaAberta[] }>("janelas", { ignorar: process.pid })]);
      const l = j.elementos.filter((e) => ["Edit", "Document"].includes(e.tipo) && e.nome === c.campo), f = janelas.find((x) => x.frente && !x.bloqueada);
      return l.length === 1 && f ? { h: f.h, processo: f.processo, ...c, depois: l[0].valor ?? "" } : null;
    };
    const noComputador = async (parte: string, contexto: string, d: OpcoesDaTarefa): Promise<Fim> => {
      if (process.platform !== "win32") return { fim: "erro", texto: "Não consigo mexer na tela desse computador." };
      const pc = new MaosDoWindows(); pc.ligar();
      try {
        if (ehJogoAberto(await pc.pedir<JanelaCheia>("jogo", { ignorar: process.pid }).catch(() => null))) return { fim: "erro", texto: "O PC está com um jogo aberto, então não mexi nele." };
        const abrirLa = async (nome: string): Promise<Atalho | null> => (ehNavegador(nome) ? irPara(pc, "https://www.google.com", "Abri o navegador.") : await abrirPrograma({ comPressa: false, nome, programas: await appsInstalados().catch(() => []), maos: pc, pid: process.pid, sinal: meu.signal, lancar: abrirInstalado, esperar: dormir }) ?? abrirSite(pc, nome));
        const q = entender(parte), b = pesquisaDireta(parte), pronto = b ? await irPara(pc, b.url, `Pesquisei "${b.busca}".`) : q?.abrir && !q.area ? await abrirLa(q.alvo) : null;
        if (pronto) { d.avisar("passo", { texto: `${pronto.fim.replace(/\.$/, "")} no PC.` }); return { fim: "feito", texto: `${pronto.fim.replace(/\.$/, "")} no PC.` }; }
        return await rodar({ ...d, pedido: parte, contexto: contexto || undefined, maos: pc, celular: false, perigo: undefined, atalho: async () => null, feitos: undefined, abrir: abrirLa, programas: async () => (await programasDoIniciar()).filter((n) => n.length < 30), lerFoto: (jpg) => lerFoto(pc, jpg) });
      } finally { pc.fechar(); }
    };
    /** Conversa no WhatsApp e música no Spotify: feito na hora, sem IA. Null: é outra coisa, ou a tela não é a que se conhece. */
    const semPensar = async (parte: string, i: number): Promise<Fim | null> => {
      if (!cel || noJogo || mostrar || ensinada || feitos && i === jaFeitas || pedeNoPc(parte)) return null;
      const antes = minhaFila.slice(0, i), quem = conversaPedida(parte, antes), musica = quem ? "" : musicaPedida(parte, antes); if (!quem && !musica) return null;
      const avisar = (texto: string) => d.avisar("passo", { texto }), contatos = limparContatos(lerCofre("lumeContatos"));
      await cel.pedir("comecar", { cor: d.cor, bloqueados: d.bloqueados, quieto: 0 });
      const r = await (quem
        ? abrirConversa(cel, quem, { avisar, dormir, contatos, perguntar: d.perguntar, guardar: (q, salvo) => { try { gravarCofre("lumeContatos", { ...contatos, [q]: salvo }); } catch { /* sem a cifra do Windows, pergunta de novo */ } } })
        : tocarNoSpotify(cel, musica, {
            ligado: spotify.isConnected(),
            achar: async (q) => { const c = /\b(?:playlist|[aá]lbum|disco|podcast)\b/i.test(q) ? await spotify.acharColecao(q) : null; if (c) return { uri: c.uri, nome: c.nome }; const f = await spotify.acharFaixa(q); return f ? { uri: f.uri, nome: f.artist ? `${f.track}, de ${f.artist}` : f.track } : null; },
            tocar: (uri) => spotify.tocarNo("celular", uri.startsWith("spotify:track:") ? uri : { contexto: uri }),
          }, { avisar, dormir }, /spotify/i.test(parte))
      ).catch((e: Error & { parado?: string }) => { if (e.parado || meu.signal.aborted) throw e; console.warn("[lume] o caminho sem IA não deu:", e.message); return null; });
      if (r?.fim === "feito") d.avisar("passo", { texto: r.texto });
      return r;
    };
    /** Ele pegou o mouse (ou encostou na tela do celular): pausa, e só segue depois do sim (02/01). */
    const comPausa = async (p: OpcoesDaTarefa): Promise<Fim> => {
      for (let t = p, vez = 0; ; vez++) {
        const de = estado.passos.length, r = await rodar(t);
        if (r.fim !== "parado" || relato.parou !== (cel ? "toque" : "mouse") || meu.signal.aborted || vez && estado.passos.length === de) return r;
        if (!(await d.confirmar(`Continuar de onde parei. Pausei porque você mexeu ${cel ? "na tela" : "no mouse"}`))) return meu.signal.aborted ? r : { fim: "parado", texto: "Certo, parei aqui." };
        t = { ...t, feitos: [...(t.feitos ?? []), ...estado.passos.slice(de).map((x) => x.texto)].slice(-14) };
      }
    };
    const fazer = async (parte: string, contexto: string, i: number): Promise<Fim> => {
      desde = estado.passos.length;
      const entrada = noJogo || mostrar || ensinada ? null : loginDe(parte); if (entrada) comLogin = true;
      if (entrada && "falta" in entrada) return { fim: "erro", texto: entrada.falta };
      // Com "continua", a página já está aberta: abrir de novo apagaria o que ele digitou.
      if (entrada) {
        const aberta = !!feitos && i === jaFeitas;
        if (!aberta) { if (cel) { if (!(await abrirNoSite(entrada.url))) return { fim: "erro", texto: `Não consegui abrir o site do ${entrada.nome}. Abra você e me peça de novo.` }; } else await irPara(m, entrada.url); }
        d.avisar("passo", { texto: `Abri o ${entrada.nome} para entrar` });
        return rodar({ ...d, pedido: parte, feitos: i === jaFeitas ? feitos : undefined, login: { nome: entrada.nome, url: entrada.url, direta: entrada.direta && !aberta },
          contexto: [contexto, `O site ${entrada.nome} já está aberto. Falta entrar na conta dele: se não há onde digitar usuário e senha, clique em Entrar (Log in, Sign in). Nunca crie conta nova. Verificação de robô e código de segurança são só com ele.`].filter(Boolean).join("\n") });
      }
      if (o.outroJeito) contexto = [contexto, o.outroJeito].filter(Boolean).join("\n");
      const pronta = o.outroJeito ? null : await semPensar(parte, i); if (pronta) return pronta;
      // "Lê o endereço no WhatsApp e abre no mapa do PC": esta parte é na tela do computador, e o que veio do celular vai junto.
      if (cel && varias && pedeNoPc(parte) && !ehDaEly(semDizerPc(parte))) return noComputador(semDizerPc(parte), contexto, d);
      if (varias && o.ely && parteDaEly(parte, minhaFila[i - 1], !!cel) && !(cel && (/\b(toca|musica|spotify|playlist|volume)\b/.test(semAcento(parte)) || /relogio/.test(semAcento(minhaFila[i - 1] ?? ""))) && !pedeNoPc(parte))) {
        d.avisar("passo", { texto: parte });
        return o.ely(parte).then((texto): Fim => ({ fim: "feito", texto }), (e: Error): Fim => ({ fim: "erro", texto: e.message }));
      }
      if (noJogo && varias && pedeOutraCoisa(parte, noJogo, nomesLidos)) {
        if (!mandouTirar(parte, noJogo) && !(await d.confirmar(`Tirar ${noJogo.titulo.trim() || "o jogo"} da frente para: ${parte}`))) return { fim: "parado", texto: "Certo, deixei o jogo na frente." };
        noJogo = null; // daqui em diante é fora dele
      }
      const aprendida = ensinada ?? (varias && !cel ? acharEnsinada(parte, ensinadas()) : null), partida = jogo ?? (varias && !aprendida ? jogoDoPedido(parte) : null);
      // Num pedido de várias coisas, "abre X" não precisa nem olhar a tela: é o programa X.
      const q = varias && !cel && !noJogo && !partida && !aprendida && !(i && NOME_COMUM.test(semAcento(parte))) ? entender(parte) : null, anterior = i ? minhaFila[i - 1] : "", b = varias && !cel && !noJogo && !partida && !aprendida && !acharNome(entender(anterior)?.alvo ?? "", nomesLidos.filter((n) => !NAVEGADOR.test(n))) ? pesquisaDireta(parte, anterior) : null;
      // No celular a conta e o site também saem na hora, sem depender de achar os botões na tela.
      const gesto = noJogo || partida || aprendida || o.outroJeito ? null : cel ? respostaDaConta(parte) ?? await siteNoCelular(parte) : varias ? await direto(parte, minhaFila[i - 1]) : null;
      const pronto = gesto ?? (b ? await irPara(m, b.url, `Pesquisei "${b.busca}".`) : (q?.abrir || q?.ir) && !q.area ? await programa(q.alvo, !!entender(minhaFila[i + 1] ?? "")?.abrir) ?? (q.ir && ehSite(parte, q.alvo) ? await abrirSite(m, q.alvo) : null) : null);
      if (pronto) { d.avisar("passo", { texto: pronto.fim }); return { fim: "feito", texto: pronto.fim }; }
      // "Escreve o resultado nas notas": primeiro o programa citado, para não escrever no que estava na frente.
      const citado = cel || noJogo || partida || aprendida || mostrar || pesquisaDireta(parte)?.disse || telaDoAjuste(parte) || contou && telaDoAjuste(contou) ? null : programaCitado(parte, nomesLidos);
      if (citado) await programa(citado);
      // Com o Shizuku ligado, o celular vira a chave na hora; sem ele, o cérebro toca nela em Configurações.
      const naHora = cel ? chaveNoCelular(parte) : null, virou = cel && naHora ? await fazerNoCelular(cel, naHora, dormir) : null;
      if (virou) { d.avisar("passo", { texto: virou.fim }); return { fim: "feito", texto: virou.fim }; }
      const chave = cel ? telaDaChave(parte) : null, troca = cel || noJogo || partida || aprendida || mostrar ? null : telaDoAjuste(parte) ?? (contou && !i ? telaDoAjuste(contou) : null);
      if (cel && chave) await fazerNoCelular(cel, { acao: chave, fala: "" }, dormir);
      if (troca) { await shell.openExternal(troca); await dormir(900); await m.pedir("assentar", { max: 1500 }); }
      const deQue = contou && !i && !telaDoAjuste(parte) ? contou : parte, queixa = troca || chave ? (cel && queixaDoCelular(deQue)?.dica) || dicaDaQueixa(cel ? semDizerCelular(deQue) : deQue, !!cel) : ""; contexto = [contexto, oMotivo(contou), queixa].filter(Boolean).join("\n");
      const dica = noJogo || partida || aprendida || mostrar || gestoDeJanela(parte) || /^(?:me )?(?:escrev|digit|anot|mand|respond|envi|pesquis|procur|busc)/.test(semAcento(parte)) ? "" : dicaDeJogo(parte);
      const so = noJogo || cel ? null : gestoDeJanela(parte), trava = so && "alvo" in so && so.alvo ? so.alvo : "";
      if (trava) contexto = [contexto, `Mexa SÓ em "${trava}". Não feche, não minimize e não clique em nenhuma outra janela. Se não achar, conclua dizendo que não achou.`].filter(Boolean).join("\n");
      const p = { ...d, ...(trava ? { perigo: (x: Passo) => (x.acao === "tecla" && /^(?:win\+(?:d|m|home)|alt\+f4)$/.test(x.tecla ?? "") ? `Apertar ${x.tecla}, que mexe em outras janelas` : "") } : {}), ...(jogoAberto && !noJogo ? { cena: false, perigo: undefined } : {}), contexto: noJogo ? [dicaNoJogo(noJogo), contexto].filter(Boolean).join("\n") : contexto || undefined, ensinada: aprendida, feitos: i === jaFeitas ? feitos : undefined, pedido: comRestricao(parte, div.restricao) + dica + (apontou && !i ? `. (${apontou})` : "") };
      const r = partida ? await jogarNaTela(partida, p, narrar) : await comPausa(p);
      return dica && r.fim !== "parado" ? { ...r, texto: `${r.texto} Esse jogo eu não treinei: foi uma tentativa.` } : r;
    };
    r = recusou ? { fim: "parado", texto: "Certo, deixei o jogo na frente. Me peça de novo quando sair dele." } : (await emPartes({ fila: minhaFila, restricao: div.restricao, feitas, sinal: meu.signal, fazer: async (parte, contexto, i) => { fez = {}; const r = await fazer(parte, contexto, i); if (!cel) { const v = voltaDa(parte, r, { arquivo: fez.arquivo, texto: await escritoAgora().catch(() => null) }); if (v) voltas.push(v); } return r; }, antes: d.conversa.filter((c) => c.de === "Lume").map((c) => c.texto).slice(-3), achar: (q, p, t) => acharValor(q, p, esconderNoTexto(t, d.ficha ?? {}), AbortSignal.any([meu.signal, AbortSignal.timeout(8_000)])), andou: (i, total, parte) => { if (total > 1) mudar({ parte: { de: i + 1, total, texto: parte, lista: listaDasPartes(minhaFila, feitas) } }); } })).fim;
    const aberto = porDados(r.texto, d.ficha ?? {}); if (!aberto.falta) r = { ...r, texto: aberto.texto }; // para ele, o dado; para a IA, o apelido
  } catch (e) {
    const p = e as Error & { parado?: string };
    if (p.parado || meu.signal.aborted) { r = { fim: "parado", texto: p.parado === "toque" ? 'Você mexeu na tela, então parei. Diga "continua" que eu sigo de onde parei.' : "Parei." }; relato = { ...relato, parou: /bloquead/.test(p.message) ? "tela bloqueada" : p.parado === "parar" ? "botão no celular" : p.parado ?? "" }; }
    else r = { fim: "erro", texto: `Não consegui: ${e instanceof Error ? e.message : String(e)}` };
  } finally {
    clearInterval(vigia);
    const livre = !tarefa || tarefa === meu; // solta à força, outra já pode estar no lugar dela
    if (!cel && livre) globalShortcut.unregister("Escape");
    // A foto do fim sai depois da resposta: ele não espera por ela.
    if (m instanceof MaosDoWindows && !meu.signal.aborted && !comLogin && !o.desfazendo) fotoNoFim = Promise.race([fotoDoFim(m), new Promise<string>((ok) => setTimeout(ok, 5000, ""))]).catch(() => "");
    void fotoNoFim.finally(() => m.fechar());
    if (tarefa === meu) { tarefa = null; maos = null; resposta = null; fila = null; }
    if (!cel && livre) { desenhar(null); protegerCamada(false); devolverJanela(); }
  }
  if (soltas.has(meu)) return r;
  if (r.fim === "feito" && (lugarDoFim as Lugar | null)?.tipo === "escola" && pediuEntregas(pedido)) { const n = porEmHoje(entregasDaFala(r.texto)); if (n) r = { ...r, texto: `${r.texto} ${n === 1 ? "Coloquei em Hoje, com lembrete." : `Coloquei as ${n} em Hoje, com lembrete.`}` }; }
  r = contarParada(r, pedido, estado.passos.slice(desde).map((p) => p.texto));
  if (narrou && r.fim === "parado") interromperTudo();
  // Quem pediu por voz já ouve o resultado de quem chamou.
  else if (narrou && !o.aoPerguntar) void falar(r.texto).catch(() => {});
  lembrar(pedido, r.texto);
  if (!cel && !o.desfazendo && relato.parou !== "tela bloqueada") {
    const reg: Registro = { id: `h${t0.toString(36)}`, em: t0, pedido, fim: r.fim, texto: r.texto, voltas };
    void fotoNoFim.then((foto) => { if (foto !== null) gravarHistorico(guardarTarefa(lerHistorico(), { ...reg, foto: foto || undefined }, [...SEMPRE_BLOQUEADOS, ...cfg.lumeBloqueados])); }).catch((e) => console.warn("[lume] não guardei no histórico:", (e as Error).message));
  }
  const velha = ultimo?.cel === !!cel ? ultimo.memoria : SEM_MEMORIA;
  ultimo = { em: Date.now(), cel: !!cel, pedido, memoria: guardar(velha, minhaFila, Date.now(), nomesLidos), passos: r.fim === "feito" ? null : [...(feitos ?? []), ...estado.passos.slice(desde).map((p) => p.texto)].slice(-14), ...(minhaFila.length > 1 ? { partes: { ...paraContinuar(minhaFila, feitas), restricao: div.restricao } } : {}) };
  mudar({ trabalhando: false, agora: "", fim: r, ...(estado.parte ? { parte: { ...estado.parte, lista: listaDasPartes(minhaFila, feitas) } } : {}) });
  console.log(`[lume] ${r.fim} em ${Date.now() - t0} ms, ${estado.passos.length} passo(s), primeiro em ${primeiro} ms`);
  // Sem o texto do fim: ele pode ter o pedido dele ou algo lido na tela.
  const s = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`;
  if (r.fim !== "feito") console.log(`[lume] parou: ${meu.signal.aborted ? quemParou : cel?.motivo && r.fim === "parado" ? `celular (${cel.motivo})` : relato.parou || "sozinho"}; parte ${Math.min(feitas.length + 1, minhaFila.length)} de ${minhaFila.length}; ${s(conta.respostas, "resposta", "respostas")}, ${s(conta.invalidas, "inválida", "inválidas")}, ${s(conta.pontos, "busca", "buscas")} de ponto; últimos: ${relato.passos.join(", ") || "nenhum"}`);
  return r;
}

/** "Entra no Gmail". "Vai pra aba do YouTube" é a que já está aberta, e não outra. */
const ehSite = (pedido: string, alvo: string): boolean => !/\b(?:aba|guia)\b/.test(semAcento(pedido)) && !!siteConhecido(alvo);
/** "Volta pro Paint", "quanto é 12 vezes 8 na calculadora": não há o que entender, é só fazer. */
function ehObvio(pedido: string): boolean {
  const q = entender(pedido);
  return !!((q?.abrir || q?.ir) && !q.area && acharNome(q.alvo, nomesLidos)) || !!contaDe(pedido) || !!pesquisaDireta(pedido)?.disse || !!gestoDeJanela(pedido) || !!lugarDireto(pedido, "", siteConhecido) || !!q?.ir && ehSite(pedido, q.alvo);
}

/** Um pedido de várias coisas em que pelo menos uma é na tela. */
function temParteDaTela(pedido: string, cel = false): boolean {
  const { partes } = dividir(pedido, nomesLidos);
  return partes.length > 1 && partes.some((p, i) => (cel ? tarefaDoCelular(p) : ehObvio(p)) || ehTarefaDoLume(p) && !parteDaEly(p, partes[i - 1]));
}

/**
 * Ele falou com o próprio Lume (janela, cápsula ou celular). Pedido claro vai direto para a tela; o
 * resto o Lume entende primeiro: conversa ele responde, música e lembrete a Ely faz por trás.
 */
/** Pedido do celular com o PC sozinho: a cápsula que abriu para ele sai da tela depois da resposta. */
export const atenderNoLume = (pedido: string, o: OpcoesDoPedido = {}): Promise<Fim> => {
  const recolhe = !!o.quieto && !o.celular && !camadaVisivel();
  return saidas.com(() => atender(pedido, o)).finally(() => { if (recolhe) setTimeout(() => { if (!tarefa && !gravador && !lumeAoVivo()) fecharCamada(); }, 7000); });
};
async function atender(pedido: string, o: OpcoesDoPedido): Promise<Fim> {
  const daVigia = cuidarDaVigia(pedido, o); if (daVigia) return daVigia;
  const inteiro = completo(pedido, false);
  if (!("pedido" in inteiro)) return pedirAoLume(pedido, o);
  pedido = inteiro.pedido;
  if (tarefa || gravador || estado.mostrou || ehTarefaDoLume(pedido) || ehObvio(pedido)) return pedirAoLume(pedido, o);
  // "Abre o GitHub e coloca uma música": cada parte vai para quem sabe.
  if (temParteDaTela(pedido)) return pedirAoLume(pedido, o);
  const meu = tarefa = new AbortController(), t0 = Date.now(); recados = [];
  mudar({ trabalhando: true, pedido, agora: "Pensando", passos: [], pergunta: "", confirma: "", fim: null, celular: false });
  const daEly = !!o.ely && ehDaEly(pedido), m = daEly ? null : prontas = new MaosDoWindows();
  try { return await entenderEFazer(pedido, o, meu, t0, daEly, m && await janelaDaVez(m)); } finally { if (m && prontas === m) { prontas = null; m.fechar(); } }
}
/** As mãos já ligadas para ler a janela da frente; a tarefa que vier em seguida usa as mesmas. */
let prontas: MaosDoWindows | null = null;
async function janelaDaVez(m: MaosDoWindows): Promise<string> {
  m.ligar();
  const j = await Promise.race([m.pedir<JanelaCheia>("jogo", { ignorar: process.pid, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados] }), new Promise<null>((ok) => setTimeout(ok, 2000, null))]).catch(() => null);
  return j ? `${(j.titulo ?? "").trim().slice(0, 160)}${ehJogoAberto(j) ? " (jogo em tela cheia; pedido sobre o jogo é \"tela\")" : ""}` : "";
}
async function entenderEFazer(pedido: string, o: OpcoesDoPedido, meu: AbortController, t0: number, daEly: boolean, janela: string | null): Promise<Fim> {
  const t = daEly ? { tipo: "ely" as const, pedido, resposta: "" } : await triar({ pedido, conversa: conversa.slice(-6), janela: janela ?? "" }, AbortSignal.any([meu.signal, AbortSignal.timeout(7_000)])).catch(() => null);
  console.log(`[lume] entendeu "${t?.tipo ?? "nada"}" em ${Date.now() - t0} ms`);
  const acabar = (r: Fim): Fim => { if (soltas.has(meu)) return r; tarefa = null; if (r.fim !== "parado") lembrar(pedido, r.texto); mudar({ trabalhando: false, agora: "", fim: r }); return r; };
  if (meu.signal.aborted || (o.vale && !o.vale())) return acabar({ fim: "parado", texto: `Parei antes de começar. Faltou: ${pedido.slice(0, 160)}. Me peça de novo quando quiser.` });
  if (t?.tipo === "conversa") return acabar({ fim: "feito", texto: t.resposta });
  if (t?.tipo === "ely" && o.ely) {
    mudar({ agora: "Fazendo" });
    return acabar(await o.ely(t.pedido).then((texto): Fim => ({ fim: "feito", texto }), (e: Error): Fim => ({ fim: "erro", texto: `Não consegui: ${e.message.replace(/[.\s]+$/, "")}. Me peça de novo daqui a pouco.` })));
  }
  const mais = recados.splice(0).join(". "); tarefa = null;
  // "Não envia", senha e número: o que ele escreveu vale mais que a versão arrumada.
  const claro = !t || t.pedido === pedido ? pedido : /\b(nao|sem|senha)\b|\d/.test(semAcento(pedido)) || falaDeJogo(pedido) ? `${pedido} (ou seja: ${t.pedido})` : t.pedido;
  return pedirAoLume(mais ? `${claro}. ${mais}` : claro, o);
}

/**
 * O celular fala com o Lume por aqui. `comecar`: uma tarefa nos apps dele; responde `{ id }`, ou
 * `{ lume: false }` quando é conversa. Depois ele volta com o `id` e as respostas até vir o `fim`.
 */
export async function visitaDoCelular(p: Record<string, unknown>, ely?: OpcoesDoPedido["ely"]): Promise<{ id: string } | { lume: false } | { erro: string } | Entrega> {
  const pedido = typeof p.comecar === "string" ? semDizerCelular(p.comecar).slice(0, 2000) : "";
  if (pedido) {
    for (let i = 0; i < 25 && tarefa?.signal.aborted; i++) await new Promise((ok) => setTimeout(ok, 80)); // a que ele parou ainda está saindo
    if (tarefa || gravador) return { erro: "Estou no meio de outra tarefa. Pare aquela ou espere terminar." };
    const s = completo(pedido, true), claro = "pedido" in s ? s.pedido : "", limpo = enxugar(pedido, nomesLidos);
    if (p.decidir === true && claro === limpo) {
      // "Abre a calculadora no PC": quem cuida do outro aparelho é a Ely.
      const partes = dividir(limpo, nomesLidos).partes; if (partes.length === 1 && pedeNoPc(limpo)) return { lume: false };
      if (!ehTarefaDoLume(limpo) && !tarefaDoCelular(limpo) && !contaDe(limpo) && !temParteDaTela(limpo, true)) return { lume: false };
    }
    const cel = noCelular = new MaosDoCelular();
    void pedirAoLume(pedido, { celular: cel, ely }).then((fim) => { if (estado.fim !== fim) mudar({ trabalhando: false, celular: true, fim }); });
    return { id: cel.id };
  }
  const cel = noCelular;
  if (!cel || p.id !== cel.id) return { cmds: [], estado: { agora: "", pergunta: "", confirma: "" }, fim: { fim: "parado", texto: "Essa tarefa já tinha acabado no PC. Me peça de novo." } };
  cel.motivo = motivoDoCelular(p.motivo) || cel.motivo;
  const respostas = Array.isArray(p.respostas) ? (p.respostas as Resposta[]).filter((r) => r && typeof r.n === "number").slice(0, 50) : [];
  return cel.visita(respostas, () => ({ estado: { agora: estado.parte && estado.agora ? `${estado.parte.de} de ${estado.parte.total}: ${estado.agora}` : estado.agora, pergunta: estado.pergunta, opcoes: estado.opcoes, confirma: estado.confirma }, fim: estado.trabalhando ? null : estado.fim }));
}

app.on("before-quit", () => pararLume());
