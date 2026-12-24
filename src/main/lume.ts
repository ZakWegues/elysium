import { execFile } from "node:child_process";
import { app, globalShortcut, screen } from "electron";
import { getConfig, lerCofre } from "./config";
import { fichaParaUsar, limparFicha, limparSenhas, senhaPara } from "../services/lume/cofre";
import { quemOcupaGpu } from "../services/gpuGuard";
import { emJogo } from "../services/modoJogo";
import { localizar, pensar } from "../services/lume/cerebro";
import { MaosDoWindows } from "../services/lume/maos";
import { abrir, atalho } from "../services/lume/rapido";
import { msDoCursor } from "../services/lume/regras";
import { rodar } from "../services/lume/tarefa";
import type { Elemento, Fim, Passo } from "../services/lume/tipos";
import { abrirCamada, areaDaCamada, enviarAoLume, protegerCamada } from "./lumeCamada";
import { devolverJanela, recolherJanela } from "./lumeJanela";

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
export interface EstadoDoLume { trabalhando: boolean; pedido: string; agora: string; passos: PassoVisto[]; pergunta: string; confirma: string; fim: Fim | null }
let estado: EstadoDoLume = { trabalhando: false, pedido: "", agora: "", passos: [], pergunta: "", confirma: "", fim: null };
const ouvintes = new Set<(e: EstadoDoLume) => void>();
export const estadoDoLume = (): EstadoDoLume => estado;
export function aoMudarLume(fn: (e: EstadoDoLume) => void): () => void { ouvintes.add(fn); return () => { ouvintes.delete(fn); }; }
function mudar(p: Partial<EstadoDoLume>): void {
  estado = { ...estado, ...p };
  enviarAoLume("lume:tarefa", estado);
  for (const f of ouvintes) { try { f(estado); } catch { /* quem ouve não derruba a tarefa */ } }
}

let tarefa: AbortController | null = null, maos: MaosDoWindows | null = null;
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
}

/** Faz o pedido na tela. Se já há uma tarefa, o texto vira um recado para ela. */
export async function pedirAoLume(pedido: string, o: OpcoesDoPedido = {}): Promise<Fim> {
  if (recadoAoLume(pedido)) return { fim: "feito", texto: "Certo, anotei e continuo." };
  if (process.platform !== "win32") return { fim: "erro", texto: "O Lume só funciona no Windows." };
  const cfg = getConfig(), meu = tarefa = new AbortController(), t0 = Date.now();
  recados = [];
  mudar({ trabalhando: true, pedido, agora: "Olhando a tela", passos: [], pergunta: "", confirma: "", fim: null });
  recolherJanela();
  abrirCamada();
  protegerCamada(true); // a camada não entra na foto que vai para o cérebro
  ligarEsc();
  const m = maos = new MaosDoWindows();
  m.ligar();
  const nomes = programasDoIniciar();
  const lerArea = async (alvo: string, unico: (els: Elemento[], alvo: string) => Elemento | null) => {
    const { elementos } = await m.pedir<{ elementos: Elemento[] }>("area");
    return { elementos, coberto: !!unico(elementos, alvo)?.coberto };
  };
  const vigia = setInterval(() => { if (o.vale && !o.vale()) pararLume(); }, 120);
  // Jogo em tela cheia na frente: não disputa o mouse. A leitura demora; a tarefa já vai andando.
  let jogando = false;
  void emJogo().then((v) => { if (v && tarefa === meu) { jogando = true; pararLume(); } });
  let primeiro = 0, r: Fim;
  try {
    r = await rodar({
      pedido, conversa: conversa.slice(-6), maos: m, sinal: meu.signal, pid: process.pid, cor: cfg.lumeCor, ms: msDoCursor(cfg.lumeVelocidade),
      bloqueados: [...SEMPRE_BLOQUEADOS, ...cfg.lumeBloqueados], ficha: fichaParaUsar(limparFicha(lerCofre("meusDados"))), senha: (onde) => senhaPara(limparSenhas(lerCofre("lumeSenhas")), onde),
      atalho: async (janela) => atalho(pedido, janela, lerArea, await nomes),
      abrir: async (nome) => abrir(nome, lerArea, await nomes),
      icones: async () => (await m.pedir<{ elementos: Elemento[] }>("area")).elementos.map((e) => e.nome),
      ocupado: async () => { const q = await quemOcupaGpu(); return q ? `${q} está usando a placa de vídeo.` : ""; },
      pensar, localizar,
      recados: () => recados.splice(0),
      avisar: (evento, d) => {
        if (evento === "estado") mudar({ agora: String(d ?? "").slice(0, 160) || estado.agora });
        else if (evento === "passo") {
          if (!primeiro) primeiro = Date.now() - t0;
          const texto = String((d as { texto?: string })?.texto ?? "").slice(0, 160);
          mudar({ agora: texto, passos: [...estado.passos, { texto, em: Date.now() }].slice(-60) });
        }
      },
      confirmar: (motivo) => { mudar({ confirma: motivo }); o.aoPerguntar?.(motivo); return esperar<boolean>(); },
      perguntar: (texto) => { mudar({ pergunta: texto }); o.aoPerguntar?.(texto); return esperar<string>(); },
      liberarPonto: async (x, y) => { const p = screen.screenToDipPoint({ x, y }), a = areaDaCamada() ?? { x: 0, y: 0 }; enviarAoLume("lume:liberar", { x: p.x - a.x, y: p.y - a.y }); },
      desenhar,
      semEsc: async (tecla, fn) => {
        const e = tecla.split("+").includes("esc");
        if (e) globalShortcut.unregister("Escape");
        try { return await fn(); } finally { if (e && tarefa === meu) ligarEsc(); }
      },
    });
  } catch (e) {
    r = { fim: "erro", texto: `Não consegui: ${e instanceof Error ? e.message : String(e)}` };
  } finally {
    clearInterval(vigia);
    globalShortcut.unregister("Escape");
    m.fechar();
    if (tarefa === meu) { tarefa = null; maos = null; resposta = null; }
    desenhar(null);
    protegerCamada(false);
    devolverJanela();
  }
  if (jogando) r = { fim: "parado", texto: "Tem um jogo em tela cheia, então não mexi no mouse. Me peça de novo quando sair dele." };
  conversa.push({ de: "Usuário", texto: pedido }, { de: "Lume", texto: r.texto });
  conversa.splice(0, Math.max(0, conversa.length - 12));
  mudar({ trabalhando: false, agora: "", fim: r });
  console.log(`[lume] ${r.fim} em ${Date.now() - t0} ms, ${estado.passos.length} passo(s), primeiro em ${primeiro} ms`);
  return r;
}

app.on("before-quit", () => pararLume());
