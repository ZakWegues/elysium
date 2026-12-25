import { callChat, callChatComFerramentas, chaveDoProvedor, Provider } from "./llm";
import { anotarSaldoDoOpenRouter } from "./cotaProvedores";
import { atualizarLivresDoOpenRouter, cadeiaDe, Elo, gravarRanking, OPENROUTER_PREFERIDOS, rankingAtual, SO_COM_FERRAMENTAS } from "./cadeia";
import { emJogo } from "./modoJogo";

/**
 * Mede cada modelo da cadeia (10/12): o dono pediu os grátis MAIS RÁPIDOS, e o OpenRouter não
 * publica a velocidade deles. Para cada elo, duas chamadas pequenas:
 *
 *  1. conversa em streaming ("diga só: pronto") — o tempo até a 1ª palavra é o que ele sente;
 *  2. uma ferramenta só (`hora_em`, "que horas são em Tóquio?") — o modelo chama a ferramenta?
 *
 * 21/12: a Groq e o Gemini não são mais medidos todo dia (a Groq grátis tem poucos pedidos por dia, e
 * medir gastava parte): a velocidade deles vem dos pedidos de verdade (`aprenderLatencia`).
 *
 * O resultado vira o ranking da cadeia (`gravarRanking`). Roda dentro do app (as chaves ficam onde
 * estão), por pedido (Ajustes, RPC `cerebro.medir`) e 1×/dia em silêncio — sem o OpenRouter na
 * medição diária, que no plano grátis tem ~50 pedidos/dia: ele é medido ao salvar a chave e 1×/semana.
 */

export interface Medida { elo: string; ms: number | null; ferramentas: boolean; erro?: string }

const HORA_EM = {
  name: "hora_em",
  description: "Que horas são em outra cidade ou país.",
  parameters: { type: "object", properties: { lugar: { type: "string", description: "Cidade ou país" } }, required: ["lugar"] },
};

export const nomeDoElo = (e: Elo) => `${e.provider}/${e.model}`;

async function medirUm(e: Elo): Promise<Medida> {
  const t0 = Date.now();
  let primeira = 0;
  // 25/12: estes recusam conversa (400 na medição); vale o tempo da ferramenta.
  const soFerramentas = SO_COM_FERRAMENTAS.test(e.model);
  if (!soFerramentas) try {
    await callChat({
      // O gpt-oss pensa dentro do teto: com 20 a palavra nem saía.
      provider: e.provider, model: e.model, temperature: 0, maxTokens: 200, timeoutMs: 20_000, esforco: "low",
      messages: [{ role: "user", content: "Responda só com a palavra: pronto" }],
      onToken: () => { if (!primeira) primeira = Date.now(); },
    });
  } catch (err) {
    return { elo: nomeDoElo(e), ms: null, ferramentas: false, erro: err instanceof Error ? err.message.slice(0, 120) : String(err) };
  }
  let ms = (primeira || Date.now()) - t0;
  let ferramentas = false;
  try {
    const r = await callChatComFerramentas({
      provider: e.provider, model: e.model, temperature: 0, maxTokens: 100, timeoutMs: 20_000, tools: [HORA_EM],
      messages: [{ role: "system", content: "Use as ferramentas quando precisar." }, { role: "user", content: "Que horas são em Tóquio?" }],
    });
    ferramentas = r.toolCalls.some((c) => c.name === "hora_em");
    if (soFerramentas) ms = Date.now() - t0;
  } catch (err) {
    if (soFerramentas) return { elo: nomeDoElo(e), ms: null, ferramentas: false, erro: err instanceof Error ? err.message.slice(0, 120) : String(err) };
  }
  return { elo: nomeDoElo(e), ms, ferramentas };
}

let medindo: Promise<Medida[]> | null = null;

/** Mede e grava o ranking. `comOpenRouter` inclui todos os `:free` com ferramentas. */
export function medirProvedores(op: { comOpenRouter?: boolean; soOpenRouter?: boolean } = {}): Promise<Medida[]> {
  if (medindo) return medindo;
  medindo = (async () => {
    if (op.comOpenRouter) await atualizarLivresDoOpenRouter(true);
    const vistos = new Set<string>();
    const elos: Elo[] = [];
    for (const e of [...cadeiaDe("conversa"), ...cadeiaDe("ferramentas")]) {
      if (e.provider === "ollama" || vistos.has(nomeDoElo(e))) continue;
      if (e.provider === "openrouter" ? !op.comOpenRouter : op.soOpenRouter) continue;
      vistos.add(nomeDoElo(e));
      elos.push(e);
    }
    if (op.comOpenRouter) {
      // Os preferidos que a conta enxerga, não só os 5 da cadeia: o ranking decide quais entram. Até 8:
      // cada um gasta dois dos ~50 pedidos grátis do dia.
      const livres = await atualizarLivresDoOpenRouter();
      for (const id of OPENROUTER_PREFERIDOS.filter((m) => livres.includes(m)).slice(0, 8)) {
        const e: Elo = { provider: "openrouter" as Provider, model: id };
        if (!vistos.has(nomeDoElo(e))) { vistos.add(nomeDoElo(e)); elos.push(e); }
      }
    }
    const medidas: Medida[] = [];
    for (const e of elos) {
      const m = await medirUm(e);
      medidas.push(m);
      console.log(`[medir] ${m.elo}: ${m.ms === null ? `falhou (${m.erro})` : `${m.ms} ms`}${m.ms !== null ? (m.ferramentas ? " · ferramentas ok" : " · sem ferramentas") : ""}`);
    }
    // O ranking novo guarda o que foi medido agora e mantém o resto (o OpenRouter da semana).
    const ranking: Record<string, { ms: number; ferramentas: boolean }> = {};
    for (const [k, v] of Object.entries(rankingAtual())) ranking[k] = { ms: v.ms, ferramentas: v.ferramentas };
    for (const m of medidas) {
      if (m.ms === null) delete ranking[m.elo];
      else ranking[m.elo] = { ms: m.ms, ferramentas: m.ferramentas };
    }
    gravarRanking(ranking);
    return medidas;
  })().finally(() => { medindo = null; });
  return medindo;
}

/** Medição diária, leve e silenciosa: sem jogo aberto, e o OpenRouter só 1×/semana. */
export function agendarMedicao(): void {
  const rodar = async () => {
    try {
      if (await emJogo()) return;
      const r = rankingAtual();
      const orVelho = !Object.entries(r).some(([k, v]) => k.startsWith("openrouter/") && Date.now() - v.quando < 7 * 24 * 60 * 60_000);
      await conferirSaldoDoOpenRouter();
      if (orVelho) await medirProvedores({ comOpenRouter: true, soOpenRouter: true });
    } catch (e) {
      console.warn("[medir] falhou:", e instanceof Error ? e.message : e);
    }
  };
  setTimeout(() => void rodar(), 10 * 60_000).unref?.();
  setInterval(() => void rodar(), 24 * 60 * 60_000).unref?.();
}

/** Quantos pedidos grátis a conta do OpenRouter ainda tem hoje; zerado, ela sai da cadeia inteira. */
export async function conferirSaldoDoOpenRouter(): Promise<number | null> {
  const chave = chaveDoProvedor("openrouter");
  if (!chave) return null;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(10_000) });
    const restam = res.ok ? saldoDoOpenRouter(await res.json()) : null;
    if (restam !== null) anotarSaldoDoOpenRouter(restam);
    return restam;
  } catch { return null; }
}

/** O que sobra em `free_model_daily_requests` ({limit, used} ou {remaining}); `null` = não veio. Pura. */
export function saldoDoOpenRouter(j: unknown): number | null {
  const d = (j as { data?: { free_model_daily_requests?: { limit?: number; used?: number; remaining?: number } } })?.data?.free_model_daily_requests;
  if (typeof d?.remaining === "number") return d.remaining;
  return typeof d?.limit === "number" && typeof d.used === "number" ? Math.max(0, d.limit - d.used) : null;
}

/** Confere a chave nova antes de guardar: o serviço aceita? Não gasta cota de modelo. */
export async function conferirChave(qual: "openrouter" | "tavily", chave: string): Promise<{ ok: boolean; erro?: string }> {
  const url = qual === "tavily" ? "https://api.tavily.com/usage" : "https://openrouter.ai/api/v1/key";
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(10_000) });
    if (res.ok) return { ok: true };
    return { ok: false, erro: res.status === 401 || res.status === 403 ? "a chave foi recusada" : `o serviço respondeu ${res.status}` };
  } catch {
    return { ok: false, erro: "sem conexão para conferir a chave" };
  }
}
