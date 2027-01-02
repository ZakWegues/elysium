/**
 * Cota de todos os provedores de modelo (10/12). O `cotaGemini.ts` continua contando o Gemini
 * pelo dia do Google; aqui é o que a cadeia (`cadeia.ts`) precisa saber para PULAR na hora um
 * modelo que acabou de recusar, em vez de bater nele de novo no próximo pedido:
 *
 *  - 429 "por minuto" (TPM/RPM, o caso medido da Groq: o agente manda ~9 mil tokens e o plano
 *    grátis do gpt-oss-120b aceita 8 mil por minuto) → fora por ~65 s;
 *  - 429 do dia (RPD/TPD/quota) → fora por 1 h (o provedor não diz quando volta; 1 h tenta de novo
 *    sem martelar);
 *  - 401/403 (chave errada ou sem acesso ao modelo) → fora por 6 h;
 *  - 404 (modelo saiu do ar) → fora por 24 h;
 *  - 5xx, tempo esgotado, rede → fora por 30 s.
 *
 * Também conta os usos do dia por provedor, para a linha "Hoje: …" dos Ajustes.
 *
 * 21/12 (o dono: "a cota excede e demora para trocar de modelo"):
 *  - a Groq diz em cada resposta quanto sobra (`x-ratelimit-*`): o modelo sai da fila ANTES do 429;
 *  - a cota grátis do OpenRouter é da conta, não do modelo: um 429 dela tira todos;
 *  - duas demoras seguidas (tempo esgotado) tiram o modelo por 10 min; 23/12: os grátis do OpenRouter,
 *    até o dia virar, e a demora entra na velocidade dele (72 esperas à toa em 4 dias, dos mesmos dois);
 *    25/12: cada falha seguida do próprio modelo aumenta o descanso, e a conta fica em disco;
 *  - tudo fica em disco: reiniciar o app não esquece quem está sem cota (`ligarCotasNoDisco`).
 */
import * as fs from "node:fs";

export type Falha = { status?: number; corpo?: string; rede?: boolean; /** passou do prazo */ tempo?: boolean; /** respondeu sem texto nenhum */ vazio?: boolean; /** o JSON veio torto duas vezes */ torto?: boolean; /** não prestou, mas (ainda) não é culpa dele: só conta o uso */ perdoada?: boolean; /** o provedor disse quando voltar */ esperaMs?: number };
/** O que a Groq informou na última resposta de um modelo. */
export type Limites = { pedidos?: number; pedidosDe?: number; pedidosVolta?: number; tokens?: number; tokensDe?: number; tokensVolta?: number };

/** `castigo`: fora por demora, vazio, queda ou rede. Não é cota: tentar antes da hora pode dar certo. */
type Bloqueio = { ate: number; motivo: string; castigo?: boolean };
const bloqueios = new Map<string, Bloqueio>();
const usos = new Map<string, { ok: number; falhas: number; dia: string }>();
const limites = new Map<string, Limites>();
/** Falhas seguidas que são do modelo (25/12): cada uma aumenta o descanso; um acerto, ou um dia sem tropeço (`ate`), zera. */
const tropecos = new Map<string, { n: number; ate: number }>();
const latencias = new Map<string, number>();
let ultimo: { modelo: string; em: number } | null = null;
const CONTA = "*";

const chave = (provedor: string, modelo: string) => `${provedor}/${modelo}`;
const hoje = (agora: number) => new Date(agora).toISOString().slice(0, 10);

/** Por quanto tempo tirar um modelo da fila depois desta falha (ms), e por quê. Pura. */
export function pausaPorFalha(f: Falha, agora = Date.now()): { ms: number; motivo: string } {
  const corpo = (f.corpo ?? "").toLowerCase();
  if (f.perdoada) return { ms: 0, motivo: "sem resposta útil" };
  if (f.torto) return { ms: 0, motivo: "JSON inválido" };
  if (f.status === 429 && f.esperaMs) {
    const ms = Math.min(24 * 60 * 60_000, Math.max(2_000, f.esperaMs + 500));
    return { ms, motivo: ms > 10 * 60_000 ? "cota do dia" : "limite por minuto" };
  }
  if (f.status === 429) {
    // O Gemini diz no `quotaId` qual cota foi (…PerMinute… ou …PerDay…); a Groq, no texto.
    if (/perminute|per minute|tokens per min|requests per min|\btpm\b|\brpm\b|try again in \d+(\.\d+)?s/.test(corpo)) return { ms: 65_000, motivo: "limite por minuto" };
    // 15/12: a cota grátis do OpenRouter (50 pedidos/dia sem crédito) só volta na virada do dia em UTC.
    if (/free-models-per-day/.test(corpo)) return { ms: Math.max(60 * 60_000, ateViradaUtc(agora)), motivo: "cota grátis do dia" };
    if (/perday|per day|\brpd\b|\btpd\b|daily/.test(corpo)) return { ms: 60 * 60_000, motivo: "cota do dia" };
    if (/quota|exhausted/.test(corpo)) return { ms: 5 * 60_000, motivo: "cota" };
    return { ms: 65_000, motivo: "limite" };
  }
  if (f.status === 401 || f.status === 403) return { ms: 6 * 60 * 60_000, motivo: "chave recusada" };
  if (f.status === 404) return { ms: 24 * 60 * 60_000, motivo: "modelo fora do ar" };
  if (f.status === 402) return { ms: 6 * 60 * 60_000, motivo: "sem crédito" };
  if (f.status === 400) return { ms: 0, motivo: "pedido recusado" };
  if (f.tempo) return { ms: 30_000, motivo: "demorou demais" };
  if (f.vazio) return { ms: 0, motivo: "respondeu vazio" };
  return { ms: 30_000, motivo: f.rede ? "sem conexão" : `falhou${f.status ? ` (${f.status})` : ""}` };
}

/** Quanto falta para a meia-noite em UTC (quando as cotas diárias do OpenRouter voltam). Pura. */
export function ateViradaUtc(agora: number): number {
  const d = new Date(agora);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - agora;
}

/** Pedidos (certos e errados) feitos hoje a um provedor. */
export function usosDoDia(provedor: string, agora = Date.now()): number {
  const u = usos.get(provedor);
  return u && u.dia === hoje(agora) ? u.ok + u.falhas : 0;
}

export function modeloBloqueado(provedor: string, modelo: string, agora = Date.now()): boolean {
  const fora = (k: string) => (bloqueios.get(k)?.ate ?? 0) > agora;
  return fora(chave(provedor, modelo)) || fora(chave(provedor, CONTA));
}

/** Quando o modelo volta para a fila (ms do relógio). 0: está nela. */
export function voltaDoModelo(provedor: string, modelo: string, agora = Date.now()): number {
  const ate = Math.max(bloqueios.get(chave(provedor, modelo))?.ate ?? 0, bloqueios.get(chave(provedor, CONTA))?.ate ?? 0);
  return ate > agora ? ate : 0;
}

/** 25/12: quem está fora só de castigo (não por cota), do que volta primeiro ao último. */
export function deCastigo(agora = Date.now()): { provedor: string; modelo: string }[] {
  return [...bloqueios].filter(([k, b]) => b.castigo && b.ate > agora && (bloqueios.get(chave(k.split("/")[0], CONTA))?.ate ?? 0) <= agora)
    .sort((a, b) => a[1].ate - b[1].ate)
    .map(([k]) => ({ provedor: k.split("/")[0], modelo: k.slice(k.indexOf("/") + 1) }));
}

/** "2m59.56s", "7.66s", "120ms", "1h2m" (o formato dos cabeçalhos da Groq) → ms. Pura. */
export function duracaoMs(t: string | null | undefined): number | undefined {
  if (!t) return undefined;
  if (/^\d+(\.\d+)?$/.test(t.trim())) return Number(t) * 1000;
  const un: Record<string, number> = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1000, ms: 1 };
  let total = 0, achou = false;
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)(ms|d|h|m|s)/g)) { total += Number(m[1]) * un[m[2]]; achou = true; }
  return achou ? Math.ceil(total) : undefined;
}

/** A falha HTTP, com o prazo que o provedor deu para voltar (`retry-after`, só a Groq manda). */
export function falhaHttp(res: { status: number; headers: { get(nome: string): string | null } }, corpo: string): Falha {
  const esperaMs = res.status === 429 ? duracaoMs(res.headers.get("retry-after")) : undefined;
  return { status: res.status, corpo, ...(esperaMs ? { esperaMs } : {}) };
}

/** Lê os `x-ratelimit-*` de uma resposta (só a Groq manda). Sem pedidos no dia → fora até a volta. */
export function anotarLimites(provedor: string, modelo: string, h: { get(nome: string): string | null }, agora = Date.now()): void {
  const num = (n: string) => { const v = h.get(`x-ratelimit-${n}`); return v === null || v === "" || Number.isNaN(Number(v)) ? undefined : Number(v); };
  const volta = (n: string) => { const ms = duracaoMs(h.get(`x-ratelimit-reset-${n}`)); return ms === undefined ? undefined : agora + ms; };
  const l: Limites = {
    pedidos: num("remaining-requests"), pedidosDe: num("limit-requests"), pedidosVolta: volta("requests"),
    tokens: num("remaining-tokens"), tokensDe: num("limit-tokens"), tokensVolta: volta("tokens"),
  };
  if (l.pedidos === undefined && l.tokens === undefined) return;
  limites.set(chave(provedor, modelo), l);
  if (l.pedidos === 0 && l.pedidosVolta) { bloqueios.set(chave(provedor, modelo), { ate: l.pedidosVolta, motivo: "cota do dia" }); gravar(); }
}

/** Quanto há agora num balde que enche aos poucos e fica cheio em `voltaEm`. Pura. */
function noBalde(resta: number, de: number, voltaEm: number | undefined, janelaMs: number, agora: number): number {
  if (!voltaEm || voltaEm <= agora) return de;
  // O que já voltou desde a última resposta conta.
  return Math.min(de, Math.max(resta, de - Math.min(de - resta, (voltaEm - agora) * (de / janelaMs))));
}

/**
 * 25/12: sobra pedido do dia para o fundo? A Groq grátis dá 100 por modelo (visto nos cabeçalhos dela);
 * os últimos 40% ficam para a conversa. Sem informação, sobra.
 */
export function sobraParaOFundo(provedor: string, modelo: string, agora = Date.now()): boolean {
  const l = limites.get(chave(provedor, modelo));
  if (!l?.pedidosDe || l.pedidos === undefined) return true;
  return noBalde(l.pedidos, l.pedidosDe, l.pedidosVolta, 24 * 60 * 60_000, agora) >= l.pedidosDe * 0.4;
}

/** Cabe um pedido de `tokens` agora? `undefined` = o provedor ainda não disse. */
export function cabeAgora(provedor: string, modelo: string, tokens: number, agora = Date.now()): boolean | undefined {
  const l = limites.get(chave(provedor, modelo));
  if (!l?.tokensDe) return undefined;
  if (tokens >= l.tokensDe * 0.95) return false;
  return l.tokens === undefined || tokens < noBalde(l.tokens, l.tokensDe, l.tokensVolta, 60_000, agora);
}

/** 21/12: a velocidade vem dos pedidos de verdade (média que puxa para os últimos), sem gastar cota medindo. */
export function aprenderLatencia(provedor: string, modelo: string, ms: number): void {
  const k = chave(provedor, modelo), antes = latencias.get(k);
  latencias.set(k, Math.round(antes === undefined ? ms : antes * 0.7 + ms * 0.3));
}
export function latenciasAprendidas(): Record<string, number> {
  return Object.fromEntries(latencias);
}

/** O saldo grátis do OpenRouter (`GET /api/v1/key`): zerado, a conta inteira fica fora até a virada. */
export function anotarSaldoDoOpenRouter(restam: number | null, agora = Date.now()): void {
  if (restam === null || restam > 0) { if (bloqueios.delete(chave("openrouter", CONTA))) gravar(); return; }
  bloqueios.set(chave("openrouter", CONTA), { ate: agora + ateViradaUtc(agora), motivo: "cota grátis do dia" });
  gravar();
}

function contar(provedor: string, ok: boolean, agora: number): void {
  const d = hoje(agora);
  const u = usos.get(provedor);
  const atual = u && u.dia === d ? u : { ok: 0, falhas: 0, dia: d };
  if (ok) atual.ok++; else atual.falhas++;
  usos.set(provedor, atual);
}

export function registrarSucesso(provedor: string, modelo: string, agora = Date.now()): void {
  const k = chave(provedor, modelo);
  const tropecou = tropecos.delete(k);
  if (bloqueios.delete(k) || tropecou) gravar();
  // "Último" é quem respondeu a ele, não quem buscou ou transcreveu.
  if (provedor !== "busca" && !/whisper/.test(modelo)) ultimo = { modelo: k, em: agora };
  contar(provedor, true, agora);
  if (agora - gravadoEm > 60_000) gravar();
}

/** O tempo que uma resposta que não veio conta na velocidade do modelo. */
const DEMORA_MS = 30_000;
function ateMeiaNoite(agora: number): number {
  const d = new Date(agora);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - agora;
}

/** A falha é do modelo (demorou, veio vazio ou torto, caiu), e não da internet, da cota ou do nosso pedido? Pura. */
function culpaDoModelo(provedor: string, f: Falha): boolean {
  if (f.tempo || f.vazio || f.torto || (f.status ?? 0) >= 500) return true;
  // No OpenRouter é o modelo grátis sem vaga ou recusando; vem com 400, 404 ou 429.
  return provedor === "openrouter" && /provider returned error/i.test(f.corpo ?? "");
}

const DIA_MS = 24 * 60 * 60_000;
/** O descanso da 2ª falha seguida em diante. Pura. */
function descanso(provedor: string, f: Falha, seguidas: number, agora: number): number {
  // O grátis que demora fica fora por dias; os da conversa voltam logo.
  if (f.tempo) return provedor === "openrouter" ? Math.min(7 * DIA_MS, ateMeiaNoite(agora) + (2 ** (seguidas - 2) - 1) * DIA_MS) : 10 * 60_000;
  return Math.min((provedor === "openrouter" ? 120 : 30) * 60_000, ((f.status ?? 0) >= 500 ? 2 : 10) * 60_000 * 3 ** (seguidas - 2));
}

/** Anota a falha e devolve quanto tempo o modelo fica fora (0 = não sai da fila). */
export function registrarFalha(provedor: string, modelo: string, f: Falha, agora = Date.now()): number {
  let { ms, motivo } = pausaPorFalha(f, agora);
  contar(provedor, false, agora);
  let alvo = chave(provedor, modelo);
  const culpa = culpaDoModelo(provedor, f);
  if (f.tempo) aprenderLatencia(provedor, modelo, DEMORA_MS);
  // Quem já está fora não tropeça de novo: são pedidos que tinham largado juntos.
  if (culpa && !modeloBloqueado(provedor, modelo, agora)) {
    const t = tropecos.get(alvo), n = (t && t.ate > agora ? t.n : 0) + 1;
    if (n >= 2) ms = Math.max(ms, descanso(provedor, f, n, agora));
    // De castigo não há como tropeçar: o dia conta de quando ele volta.
    tropecos.set(alvo, { n, ate: agora + ms + DIA_MS });
    if (!ms) gravar();
  }
  // A cota grátis do OpenRouter é da conta: trocar de modelo lá dentro não adianta.
  if (provedor === "openrouter" && f.status === 429 && /free-models-per-(day|min)/i.test(f.corpo ?? "")) {
    alvo = chave(provedor, CONTA);
    if (/per-min/i.test(f.corpo ?? "")) ms = 60_000;
  }
  if (ms > 0) {
    if ((bloqueios.get(alvo)?.ate ?? 0) < agora + ms) bloqueios.set(alvo, { ate: agora + ms, motivo, ...(culpa || f.rede ? { castigo: true } : {}) });
    gravar();
    console.warn(`[cadeia] ${alvo} fora por ${Math.round(ms / 1000)} s (${motivo})`);
  }
  return ms;
}

/** Para os Ajustes e o diagnóstico: usos do dia e o que está fora agora. */
export function resumoDosProvedores(agora = Date.now()): { usos: Record<string, { ok: number; falhas: number }>; fora: { modelo: string; motivo: string; volta: number }[]; restam: { modelo: string; pedidos: number; de?: number }[]; ultimo: { modelo: string; em: number } | null } {
  const d = hoje(agora);
  const u: Record<string, { ok: number; falhas: number }> = {};
  for (const [p, x] of usos) if (x.dia === d) u[p] = { ok: x.ok, falhas: x.falhas };
  const fora = [...bloqueios].filter(([, b]) => b.ate > agora).map(([m, b]) => ({ modelo: m, motivo: b.motivo, volta: b.ate }));
  const restam = [...limites].filter(([, l]) => l.pedidos !== undefined && (l.pedidosVolta ?? 0) > agora).map(([m, l]) => ({ modelo: m, pedidos: l.pedidos!, de: l.pedidosDe }));
  return { usos: u, fora, restam, ultimo };
}

// ── Em disco ─────────────────────────────────────────────────────────────────
let arquivo = "";
let gravadoEm = 0;

/** Liga a cópia em disco e traz o que ainda vale (chamado uma vez, na subida do app). */
export function ligarCotasNoDisco(caminho: string, agora = Date.now()): void {
  arquivo = caminho;
  try {
    const j = JSON.parse(fs.readFileSync(caminho, "utf8")) as { bloqueios?: [string, Bloqueio][]; usos?: [string, { ok: number; falhas: number; dia: string }][]; limites?: [string, Limites][]; latencias?: [string, number][]; tropecos?: [string, { n: number; ate: number } | null][] };
    for (const [k, b] of j.bloqueios ?? []) if (b.ate > agora) bloqueios.set(k, { ...b, ate: Math.min(b.ate, agora + 7 * DIA_MS) });
    for (const [k, u] of j.usos ?? []) if (u.dia === hoje(agora)) usos.set(k, u);
    for (const [k, l] of j.limites ?? []) limites.set(k, l);
    for (const [k, l] of j.latencias ?? []) latencias.set(k, l);
    for (const [k, t] of j.tropecos ?? []) if (t && t.ate > agora) tropecos.set(k, t);
  } catch { /* primeira vez */ }
}

function gravar(): void {
  if (!arquivo) return;
  gravadoEm = Date.now();
  try { fs.writeFileSync(arquivo, JSON.stringify({ bloqueios: [...bloqueios], usos: [...usos], limites: [...limites], latencias: [...latencias], tropecos: [...tropecos] })); } catch { /* sem disco: fica na memória */ }
}

/** Só para os testes. */
export function zerarCotas(): void {
  bloqueios.clear();
  usos.clear();
  limites.clear();
  tropecos.clear();
  latencias.clear();
  ultimo = null;
  arquivo = "";
}
