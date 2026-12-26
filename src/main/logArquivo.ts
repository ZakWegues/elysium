import { app } from "electron";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

/**
 * O log do processo principal em arquivo (bloco 97).
 *
 * Tudo o que o main escreve com `console.*` ia para o stdout de um app sem console — no
 * app instalado, para lugar nenhum. Metade das sessões de conserto começou reconstruindo o
 * que um log teria dito (o `voiceLocale` do bloco 62, o `invalid model name` do 78). Agora
 * cada linha vai também para `%APPDATA%\elysium\logs\elysium-AAAA-MM-DD.log`, com hora, e os
 * arquivos com mais de 7 dias são apagados ao abrir.
 *
 * 🔴 Nada de segredo no arquivo: a chave da Groq (`gsk_…`) e qualquer token de 64 hex (o
 * do servidor, o do Spotify) são mascarados ANTES de escrever. O log vai parar em
 * "copiar diagnóstico", que vai parar numa conversa.
 */

const DIAS = 7;
let pasta = "";
let arquivoDoDia = "";
let fila: string[] = [];
let agendado = false;

export function pastaDeLogs(): string {
  return pasta;
}

/** 31/10: chaves do Gemini (AIza…), do Google (ya29., refresh 1//) e cabeçalho de assinatura. */
const OUTRAS_CHAVES: [RegExp, string][] = [
  [/AIza[0-9A-Za-z_-]{30,}/g, "AIza***"],
  [/ya29\.[0-9A-Za-z._-]{20,}/g, "ya29.***"],
  [/\b1\/\/[0-9A-Za-z_-]{20,}/g, "1//***"],
  [/\bsk-[A-Za-z0-9_-]{20,}/g, "sk-[oculto]"],
  [/\btvly-[A-Za-z0-9_-]{16,}/g, "tvly-[oculto]"],
  [/\bfc-[a-f0-9]{24,}/g, "fc-[oculto]"],
  // O registro é feito para ser colado numa conversa ou issue: sem e-mail nem o nome da conta do Windows.
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, "[e-mail]"],
  [/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/\r\n":*?<>|]+/gi, "$1[você]"],
  [/v1:\d{9,11}:[A-Za-z0-9_-]{8,64}:[0-9a-f]{64}/g, "v1:***"],
];

export function mascarar(texto: string): string {
  for (const [re, troca] of OUTRAS_CHAVES) texto = texto.replace(re, troca);
  return texto
    .replace(/gsk_[A-Za-z0-9]{12,}/g, "gsk_[oculto]")
    // Fase 20: o segredo do cliente OAuth do Google também.
    .replace(/GOCSPX-[A-Za-z0-9_-]{10,}/g, "GOCSPX-[oculto]")
    .replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]{16,}/g, "$1[oculto]")
    .replace(/\b[a-f0-9]{64}\b/gi, "[token oculto]")
    // Fase 23.2: o token do MCP tem 48 hex e vai no caminho /mcp/<token>.
    .replace(/\b(?:[a-f0-9]{56}|[a-f0-9]{48})\b/gi, "[token oculto]")
    .replace(/\/mcp\/[^\s"'/]+/g, "/mcp/[oculto]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{16,}/gi, "$1[oculto]");
}

function dia(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatar(args: unknown[]): string {
  return args.map(a => {
    if (typeof a === "string") return a;
    if (a instanceof Error) return a.stack ?? a.message;
    try { return JSON.stringify(a); } catch { return String(a); }
  }).join(" ");
}

function descarregar(): void {
  agendado = false;
  if (!fila.length || !pasta) return;
  const hoje = path.join(pasta, `elysium-${dia()}.log`);
  arquivoDoDia = hoje;
  const bloco = fila.join("");
  fila = [];
  // Assíncrono e em lote: um console.log por quadro de telemetria não pode virar uma
  // escrita síncrona em disco no processo que também atende o microfone.
  fs.appendFile(hoje, bloco, () => { /* disco cheio ou sem permissão: o app segue */ });
}

/**
 * 25/12: em 7 dias, um terço dos avisos era o mesmo aviso outra vez (a ponte sem internet, a voz sem
 * cota). O primeiro sai na hora, como sempre; os iguais dos 10 min seguintes viram UMA linha, com
 * quantos foram e a hora do último. Só avisos e erros: a ordem dos INFO conta a história.
 */
const JUNTAR_MS = 10 * 60_000;
/** Aviso com número ou hora no meio nunca repete: sem teto, a lista cresceria o dia todo. */
const MAX_JUNTANDO = 300;
const repetidos = new Map<string, { vezes: number; ultima: string; timer: NodeJS.Timeout }>();
const horaDe = (d = new Date()) => d.toTimeString().slice(0, 8);
const contagem = (linha: string, r: { vezes: number; ultima: string }) => `${horaDe()} ${linha.split("\n")[0]} (mais ${r.vezes} ${r.vezes > 1 ? "vezes" : "vez"}, a última às ${r.ultima})\n`;

function fecharRepetido(linha: string): void {
  const r = repetidos.get(linha);
  if (!r) return;
  clearTimeout(r.timer);
  repetidos.delete(linha);
  if (r.vezes) enfileirar(contagem(linha, r));
}

function registrar(nivel: string, args: unknown[]): void {
  const linha = `${nivel} ${mascarar(formatar(args))}`;
  const r = repetidos.get(linha);
  if (r) { r.vezes++; r.ultima = horaDe(); return; }
  if (nivel !== "INFO" && repetidos.size < MAX_JUNTANDO) {
    const timer = setTimeout(() => fecharRepetido(linha), JUNTAR_MS);
    timer.unref();
    repetidos.set(linha, { vezes: 0, ultima: "", timer });
  }
  enfileirar(`${horaDe()} ${linha}\n`);
}

function enfileirar(texto: string): void {
  fila.push(texto);
  if (fila.length > 500) fila.splice(0, fila.length - 500);
  if (!agendado) { agendado = true; setTimeout(descarregar, 250); }
}

export function iniciarLogEmArquivo(): void {
  try {
    pasta = path.join(app.getPath("userData"), "logs");
    fs.mkdirSync(pasta, { recursive: true });
    const limite = Date.now() - DIAS * 86_400_000;
    for (const f of fs.readdirSync(pasta)) {
      const m = f.match(/^elysium-(\d{4})-(\d{2})-(\d{2})\.log$/);
      if (m && new Date(+m[1], +m[2] - 1, +m[3]).getTime() < limite) fs.unlink(path.join(pasta, f), () => {});
    }
  } catch {
    pasta = "";
    return;
  }
  for (const [nome, nivel] of [["log", "INFO"], ["info", "INFO"], ["warn", "AVISO"], ["error", "ERRO"]] as const) {
    const original = console[nome].bind(console);
    console[nome] = (...args: unknown[]) => { original(...args); registrar(nivel, args); };
  }
  process.on("exit", () => gravarLogAgora());
  console.log(`[log] ELYSIUM ${app.getVersion()} — log em ${pasta}`);
}

/** Escreve já o que está na fila (o `app.exit` não espera o lote de 250 ms). */
export function gravarLogAgora(): void {
  for (const linha of [...repetidos.keys()]) fecharRepetido(linha);
  if (!fila.length || !pasta) return;
  const bloco = fila.join("");
  fila = [];
  try { fs.appendFileSync(path.join(pasta, `elysium-${dia()}.log`), bloco); } catch { /* fim */ }
}

// ── Sessão (18/12) ───────────────────────────────────────────────────────────
//
// O app morreu duas vezes uns 3 min depois de abrir sem deixar nada no log nem no Windows.
// `sessao.json` marca a sessão aberta e, a cada minuto, até quando ela estava viva; o
// encerramento normal apaga o arquivo. Se ao abrir ele ainda está lá, a anterior foi morta
// (travou, foi fechada à força, o PC desligou) — e o log diz quando.
// 25/12: das 6 marcas perdidas em 7 dias, nenhuma era queda do app (2 vezes o Windows desligando,
// 4 vezes o PC apagando). Se o PC ligou depois da última batida, o mais provável é que foi o PC, mas o
// app pode ter caído antes: a frase diz só que o PC foi ligado de novo.

export interface MarcaDeSessao { versao: string; inicio: number; vivoEm: number }

const hhmm = (t: number) => new Date(t).toTimeString().slice(0, 5);

/** A frase do aviso de sessão que não fechou. `ligadoEm`: quando o Windows subiu. Pura. */
export function fraseDaSessaoPerdida(s: MarcaDeSessao, ligadoEm = 0): string {
  const depois = ligadoEm > s.vivoEm ? `; o PC foi ligado de novo às ${hhmm(ligadoEm)}` : "";
  return `[sessao] a anterior (${s.versao}, aberta às ${hhmm(s.inicio)}) terminou sem fechar; viva pela última vez às ${hhmm(s.vivoEm)}${depois}`;
}

function arquivoDaSessao(): string { return path.join(pasta, "sessao.json"); }
let batida: NodeJS.Timeout | null = null;

/** Só na instância principal (uma segunda cópia que fecha na trava não pode mexer na marca). */
export function abrirSessao(ligadoEm = Date.now() - os.uptime() * 1000): void {
  if (!pasta) return;
  try {
    const antes = JSON.parse(fs.readFileSync(arquivoDaSessao(), "utf8")) as MarcaDeSessao;
    if (typeof antes.inicio === "number" && typeof antes.vivoEm === "number") console.warn(fraseDaSessaoPerdida(antes, ligadoEm));
  } catch (e) {
    // Não havia: a anterior fechou direito. Havia e não dá para ler: parou no meio da gravação.
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") console.warn("[sessao] a anterior terminou sem fechar; marca ilegível");
  }
  const marca: MarcaDeSessao = { versao: app.getVersion(), inicio: Date.now(), vivoEm: Date.now() };
  const gravar = () => { marca.vivoEm = Date.now(); try { fs.writeFileSync(arquivoDaSessao(), JSON.stringify(marca)); } catch { /* sem disco */ } };
  gravar();
  batida = setInterval(gravar, 60_000);
  batida.unref();
}

/** Encerramento normal: a sessão fechou direito. */
export function fecharSessao(motivo: string): void {
  if (batida) { clearInterval(batida); batida = null; } // o Windows demora a desligar: a marca não pode voltar
  console.log(`[sessao] fechando (${motivo})`);
  gravarLogAgora();
  try { fs.unlinkSync(arquivoDaSessao()); } catch { /* já não existia */ }
}

/** As últimas N linhas do log de hoje (e de ontem, se hoje ainda tem pouco). */
export function ultimasLinhas(n = 60): string[] {
  if (!pasta) return [];
  const arquivos = [path.join(pasta, `elysium-${dia(new Date(Date.now() - 86_400_000))}.log`), arquivoDoDia || path.join(pasta, `elysium-${dia()}.log`)];
  const linhas: string[] = [];
  for (const a of arquivos) {
    try { linhas.push(...fs.readFileSync(a, "utf8").split(/\r?\n/).filter(Boolean)); } catch { /* não existe */ }
  }
  const contando = [...repetidos].filter(([, r]) => r.vezes).map(([linha, r]) => contagem(linha, r));
  return [...linhas, ...[...fila, ...contando].join("").split("\n").filter(Boolean)].slice(-n);
}
