import { callChat, callChatComFerramentas, Provider } from "./llm";
import { atualizarLivresDoOpenRouter, cadeiaDe, Elo, gravarRanking, rankingAtual } from "./cadeia";
import { emJogo } from "./modoJogo";

/**
 * Mede cada modelo da cadeia (10/12): o dono pediu os grátis MAIS RÁPIDOS, e o OpenRouter não
 * publica a velocidade deles. Para cada elo, duas chamadas pequenas:
 *
 *  1. conversa em streaming ("diga só: pronto") — o tempo até a 1ª palavra é o que ele sente;
 *  2. uma ferramenta só (`hora_em`, "que horas são em Tóquio?") — o modelo chama a ferramenta?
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

const nomeDoElo = (e: Elo) => `${e.provider}/${e.model}`;

async function medirUm(e: Elo): Promise<Medida> {
  const t0 = Date.now();
  let primeira = 0;
  try {
    await callChat({
      provider: e.provider, model: e.model, temperature: 0, maxTokens: 20, timeoutMs: 20_000,
      messages: [{ role: "user", content: "Responda só com a palavra: pronto" }],
      onToken: () => { if (!primeira) primeira = Date.now(); },
    });
  } catch (err) {
    return { elo: nomeDoElo(e), ms: null, ferramentas: false, erro: err instanceof Error ? err.message.slice(0, 120) : String(err) };
  }
  const ms = (primeira || Date.now()) - t0;
  let ferramentas = false;
  try {
    const r = await callChatComFerramentas({
      provider: e.provider, model: e.model, temperature: 0, maxTokens: 100, timeoutMs: 20_000, tools: [HORA_EM],
      messages: [{ role: "system", content: "Use as ferramentas quando precisar." }, { role: "user", content: "Que horas são em Tóquio?" }],
    });
    ferramentas = r.toolCalls.some((c) => c.name === "hora_em");
  } catch { /* fica sem ferramentas */ }
  return { elo: nomeDoElo(e), ms, ferramentas };
}

let medindo: Promise<Medida[]> | null = null;

/** Mede e grava o ranking. `comOpenRouter` inclui todos os `:free` com ferramentas. */
export function medirProvedores(op: { comOpenRouter?: boolean } = {}): Promise<Medida[]> {
  if (medindo) return medindo;
  medindo = (async () => {
    if (op.comOpenRouter) await atualizarLivresDoOpenRouter(true);
    const vistos = new Set<string>();
    const elos: Elo[] = [];
    for (const e of [...cadeiaDe("conversa"), ...cadeiaDe("ferramentas")]) {
      if (e.provider === "ollama" || vistos.has(nomeDoElo(e))) continue;
      if (e.provider === "openrouter" && !op.comOpenRouter) continue;
      vistos.add(nomeDoElo(e));
      elos.push(e);
    }
    if (op.comOpenRouter) {
      // Todos os grátis com ferramentas, não só os 5 da cadeia: o ranking decide quais entram.
      for (const id of await atualizarLivresDoOpenRouter()) {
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
      await medirProvedores({ comOpenRouter: orVelho });
    } catch (e) {
      console.warn("[medir] falhou:", e instanceof Error ? e.message : e);
    }
  };
  setTimeout(() => void rodar(), 10 * 60_000).unref?.();
  setInterval(() => void rodar(), 24 * 60 * 60_000).unref?.();
}

/** Confere a chave nova antes de guardar: o OpenRouter e a Mistral aceitam? Não gasta cota de modelo. */
export async function conferirChave(qual: "openrouter" | "mistral", chave: string): Promise<{ ok: boolean; erro?: string }> {
  const url = qual === "openrouter" ? "https://openrouter.ai/api/v1/key" : "https://api.mistral.ai/v1/models";
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(10_000) });
    if (res.ok) return { ok: true };
    return { ok: false, erro: res.status === 401 || res.status === 403 ? "a chave foi recusada" : `o serviço respondeu ${res.status}` };
  } catch {
    return { ok: false, erro: "sem conexão para conferir a chave" };
  }
}
