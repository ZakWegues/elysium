import { execFile } from "node:child_process";
import * as os from "node:os";
import Store from "electron-store";

/**
 * Quanto tempo ele joga cada jogo (25/12). De minuto em minuto olha a lista de NOMES dos programas
 * abertos (a mesma do Gerenciador de Tarefas); não toca no processo do jogo. Pela lista, e não pela
 * janela da frente, trocar de janela no meio da partida não parte a sessão.
 *
 * Só soma o que viu: não há palpite para o tempo em que o ELYSIUM estava fechado. Intervalo de até
 * 5 minutos entre duas olhadas com o jogo aberto conta como a mesma sessão (o app reiniciou).
 */

export interface Sessao { inicio: number; fim: number; ms: number }
/** `fora`: na última olhada o jogo não estava aberto; se voltar logo, é a mesma sessão. */
export interface Aberta { id: string; inicio: number; visto: number; ms: number; fora?: boolean }
export interface TempoDoJogo { ms: number; maior: number; ultima: number; sessoes: Sessao[] }
export interface Tempos { desde: number | null; aberta: Aberta | null; jogos: Record<string, TempoDoJogo> }

export const INTERVALO_MAXIMO = 5 * 60_000;
const DIA = 86_400_000;

function fechar(t: Tempos): Tempos {
  const a = t.aberta;
  if (!a) return t;
  const j = t.jogos[a.id] ?? { ms: 0, maior: 0, ultima: 0, sessoes: [] };
  const sessoes = a.ms > 0 ? [...j.sessoes, { inicio: a.inicio, fim: a.visto, ms: a.ms }].filter((s) => a.visto - s.fim < 35 * DIA).slice(-200) : j.sessoes;
  return { ...t, aberta: null, jogos: { ...t.jogos, [a.id]: { ms: j.ms + a.ms, maior: Math.max(j.maior, a.ms), ultima: a.visto, sessoes } } };
}

/**
 * Uma olhada. `passou` é o tempo real desde a última vez que o jogo foi visto, medido por um relógio
 * que ninguém acerta; null na primeira olhada depois de abrir o app, quando só resta a hora do PC. Pura.
 */
export function olhada(t: Tempos, id: string | null, agora: number, passou: number | null): Tempos {
  const base = t.desde === null ? { ...t, desde: agora } : t, a = base.aberta;
  if (a) {
    const vao = passou ?? agora - a.visto, junto = vao >= 0 && vao <= INTERVALO_MAXIMO;
    if (junto && id === null) return { ...base, aberta: { ...a, fora: true } };
    if (junto && id === a.id) {
      // Acertaram a hora do PC no meio: a sessão inteira anda junto, sem ganhar nem perder tempo.
      const salto = passou === null ? 0 : agora - a.visto - passou;
      return { ...base, aberta: { id: a.id, inicio: a.inicio + (Math.abs(salto) > 60_000 ? salto : 0), visto: agora, ms: a.ms + (a.fora ? 0 : vao) } };
    }
  }
  const f = fechar(base);
  return id ? { ...f, aberta: { id, inicio: agora, visto: agora, ms: 0 } } : f;
}

export interface Resumo { total: number; semana: number; ultima: number | null; maior: number }
/** Total, últimos 7 dias, última vez e maior sessão, já com a que está aberta. Pura. */
export function resumoDoJogo(t: Tempos, id: string, agora: number): Resumo {
  const j = t.jogos[id], a = t.aberta?.id === id ? t.aberta : null, limite = agora - 7 * DIA;
  const sessoes = [...(j?.sessoes ?? []), ...(a ? [{ inicio: a.inicio, fim: a.visto, ms: a.ms }] : [])];
  const ultima = Math.max(j?.ultima ?? 0, a?.visto ?? 0);
  return {
    total: (j?.ms ?? 0) + (a?.ms ?? 0),
    semana: sessoes.reduce((s, x) => s + (x.fim > limite ? Math.min(x.ms, x.fim - limite) : 0), 0),
    ultima: ultima ? Math.min(ultima, agora) : null,
    maior: Math.max(j?.maior ?? 0, a?.ms ?? 0),
  };
}

/** O jogo aberto agora, ou null. Se houver dois, fica o que já estava contando. Programa que mais de um jogo tem ("game.exe") não diz qual é: sem palpite. Pura. */
export function jogoAberto(abertos: ReadonlySet<string>, jogos: readonly { id: string; processos: string[] }[], atual: string | null): string | null {
  const l = jogos.filter((j) => j.processos.some((p) => abertos.has(p))), soDele = (p: string): boolean => jogos.filter((j) => j.processos.includes(p)).length === 1;
  return l.find((j) => j.id === atual)?.id ?? l.find((j) => j.processos.some((p) => abertos.has(p) && soDele(p)))?.id ?? null;
}

let store: Store<{ tempos: Tempos }> | null = null;
const loja = (): Store<{ tempos: Tempos }> => (store ??= new Store<{ tempos: Tempos }>({ name: "jogos-tempo", defaults: { tempos: { desde: null, aberta: null, jogos: {} } } }));
export const tempos = (): Tempos => loja().get("tempos");

const numero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0;
/**
 * O tempo que veio da cópia de segurança entra no daqui. Sessão que já está aqui (mesma hora de começo)
 * não soma de novo: importar duas vezes dá o mesmo resultado. Item estragado fica de fora. Pura.
 */
export function somarTempos(t: Tempos, veio: unknown, agora: number): Tempos {
  const v = (veio && typeof veio === "object" ? veio : {}) as Partial<Tempos>, jogos = { ...t.jogos };
  for (const [id, x] of Object.entries(v.jogos && typeof v.jogos === "object" ? v.jogos : {})) {
    if (!x || !numero(x.ms) || !numero(x.maior) || !numero(x.ultima)) continue;
    const j = jogos[id] ?? { ms: 0, maior: 0, ultima: 0, sessoes: [] }, tem = new Set(j.sessoes.map((s) => s.inicio));
    const novas = (Array.isArray(x.sessoes) ? x.sessoes : []).filter((s) => s && numero(s.inicio) && numero(s.fim) && numero(s.ms) && !tem.has(s.inicio) && agora - s.fim < 35 * DIA);
    jogos[id] = {
      ms: Math.max(j.ms + novas.reduce((a, s) => a + s.ms, 0), x.ms), maior: Math.max(j.maior, x.maior), ultima: Math.max(j.ultima, Math.min(x.ultima, agora)),
      sessoes: [...j.sessoes, ...novas.map(({ inicio, fim, ms }) => ({ inicio, fim, ms }))].sort((a, b) => a.inicio - b.inicio).slice(-200),
    };
  }
  const desde = [t.desde, v.desde].filter(numero);
  return { ...t, desde: desde.length ? Math.min(...desde) : null, jogos };
}
export function importarTempos(veio: unknown): void { loja().set("tempos", somarTempos(tempos(), veio, Date.now())); }

/**
 * O nome do programa como o Windows o escreve num comando: o acento sai numa letra da tabela antiga,
 * diferente em cada PC. Dos dois lados ele vira "?", e "Pokémon" continua sendo achado. Pura.
 */
export const nomeSimples = (s: string): string => s.normalize("NFC").replace(/[^\x20-\x7e]/g, "?").toLowerCase().replace(/\.exe$/, "");

/**
 * O `qprocess` gasta 15 vezes menos processador do que o PowerShell, mas corta nome comprido
 * ("fortniteclie..."). `cortados` são esses começos. Pura.
 */
export function lerQprocess(saida: string): { inteiros: string[]; cortados: string[] } {
  const nomes = saida.split(/\r?\n/).map((l) => /\s\d+\s+\d+ {2}(\S.*?)\s*$/.exec(l)?.[1] ?? "").filter(Boolean);
  return { inteiros: nomes.filter((n) => !n.endsWith("...")).map(nomeSimples), cortados: [...new Set(nomes.filter((n) => n.endsWith("...")).map((n) => nomeSimples(n.slice(0, -3))))] };
}
/** Um nome inteiro por linha. Pede só o nome: é a lista que o Windows já tem, e nenhum processo é aberto (o `tasklist` não garante isso). */
const NOMES_INTEIROS = ["-NoProfile", "-NonInteractive", "-Command", "[Diagnostics.Process]::GetProcesses().ProcessName"];

function rodar(programa: string, args: string[]): Promise<string | null> {
  return new Promise((ok) => {
    const p = execFile(programa, args, { windowsHide: true, timeout: 20_000, encoding: "latin1", maxBuffer: 4 * 1024 * 1024 }, (e, saida) => ok(e && !saida ? null : saida));
    // O jogo vem primeiro: esta olhada fica com a sobra do processador.
    try { if (p.pid) os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW); } catch { /* sem prioridade, segue */ }
  });
}
/**
 * Os nomes dos programas abertos: a lista vem pronta do Windows, sem abrir processo nenhum. O nome
 * cortado que pode ser um jogo só é conferido na lista completa (mais cara) quando o jogo aparece; o
 * que já está contando vale pelo começo do nome. null = não deu para olhar.
 */
export async function programasAbertos(procurados: readonly string[], contando: readonly string[], comando = rodar): Promise<Set<string> | null> {
  const q = lerQprocess(await comando("qprocess.exe", ["*"]) ?? ""), abertos = new Set(q.inteiros);
  if (abertos.size) {
    const cortado = (n: string): boolean => `${n}.exe`.length > 15 && q.cortados.some((c) => n.startsWith(c)), vistos = procurados.filter(cortado);
    if (vistos.every((n) => contando.includes(n))) { for (const n of vistos) abertos.add(n); return abertos; }
  }
  const l = (await comando("powershell.exe", NOMES_INTEIROS) ?? "").split(/\r?\n/).filter(Boolean).map(nomeSimples);
  return l.length ? new Set(l) : null;
}

/** Relógio que só anda para a frente, da última vez que o jogo foi visto por ESTE app. */
let vistoEm: number | null = null;
let olhando = false;

/** Chamada de minuto em minuto, mesmo com o mouse parado: quem joga no controle não mexe nele. */
export async function conferirTempo(jogos: readonly { id: string; processos: string[] }[], abertos: (procurados: string[], contando: string[]) => Promise<Set<string> | null> = programasAbertos): Promise<void> {
  if (olhando || (!jogos.length && !tempos().aberta)) return;
  olhando = true;
  try {
    const l = jogos.map((j) => ({ id: j.id, processos: j.processos.map(nomeSimples) })), atual = tempos().aberta?.id;
    const nomes = await abertos(l.flatMap((j) => j.processos), l.find((j) => j.id === atual)?.processos ?? []);
    if (!nomes) return;
    const antes = tempos(), id = jogoAberto(nomes, l, antes.aberta?.id ?? null), mono = performance.now();
    const depois = olhada(antes, id, Date.now(), vistoEm === null ? null : mono - vistoEm);
    vistoEm = depois.aberta ? (depois.aberta.fora ? vistoEm : mono) : null;
    if (JSON.stringify(depois) !== JSON.stringify(antes)) loja().set("tempos", depois);
  } finally { olhando = false; }
}

/** O jogo que está sendo contado agora. Sem olhada recente, ninguém sabe: null. */
export function jogandoAgora(agora = Date.now()): { id: string; desde: number; ms: number } | null {
  const a = tempos().aberta;
  return a && !a.fora && Math.abs(agora - a.visto) < 3 * 60_000 ? { id: a.id, desde: a.inicio, ms: a.ms } : null;
}
