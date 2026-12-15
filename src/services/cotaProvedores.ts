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
 * Também conta os usos do dia por provedor, para a linha "Hoje: …" dos Ajustes. Tudo em memória:
 * reiniciar o app zera, e tudo bem — o pior caso é uma tentativa a mais.
 */

export type Falha = { status?: number; corpo?: string; rede?: boolean };

const bloqueios = new Map<string, { ate: number; motivo: string }>();
const usos = new Map<string, { ok: number; falhas: number; dia: string }>();

const chave = (provedor: string, modelo: string) => `${provedor}/${modelo}`;
const hoje = (agora: number) => new Date(agora).toISOString().slice(0, 10);

/** Por quanto tempo tirar um modelo da fila depois desta falha (ms), e por quê. Pura. */
export function pausaPorFalha(f: Falha, agora = Date.now()): { ms: number; motivo: string } {
  const corpo = (f.corpo ?? "").toLowerCase();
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
  const b = bloqueios.get(chave(provedor, modelo));
  return !!b && b.ate > agora;
}

function contar(provedor: string, ok: boolean, agora: number): void {
  const d = hoje(agora);
  const u = usos.get(provedor);
  const atual = u && u.dia === d ? u : { ok: 0, falhas: 0, dia: d };
  if (ok) atual.ok++; else atual.falhas++;
  usos.set(provedor, atual);
}

export function registrarSucesso(provedor: string, modelo: string, agora = Date.now()): void {
  bloqueios.delete(chave(provedor, modelo));
  contar(provedor, true, agora);
}

/** Anota a falha e devolve quanto tempo o modelo fica fora (0 = não sai da fila). */
export function registrarFalha(provedor: string, modelo: string, f: Falha, agora = Date.now()): number {
  const { ms, motivo } = pausaPorFalha(f, agora);
  contar(provedor, false, agora);
  if (ms > 0) {
    bloqueios.set(chave(provedor, modelo), { ate: agora + ms, motivo });
    console.warn(`[cadeia] ${provedor}/${modelo} fora por ${Math.round(ms / 1000)} s (${motivo})`);
  }
  return ms;
}

/** Para os Ajustes e o diagnóstico: usos do dia e o que está fora agora. */
export function resumoDosProvedores(agora = Date.now()): { usos: Record<string, { ok: number; falhas: number }>; fora: { modelo: string; motivo: string; volta: number }[] } {
  const d = hoje(agora);
  const u: Record<string, { ok: number; falhas: number }> = {};
  for (const [p, x] of usos) if (x.dia === d) u[p] = { ok: x.ok, falhas: x.falhas };
  const fora = [...bloqueios].filter(([, b]) => b.ate > agora).map(([m, b]) => ({ modelo: m, motivo: b.motivo, volta: b.ate }));
  return { usos: u, fora };
}

/** Só para os testes. */
export function zerarCotas(): void {
  bloqueios.clear();
  usos.clear();
}
